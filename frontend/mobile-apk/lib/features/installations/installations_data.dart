import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:isar_community/isar.dart';

import '../../data/nosql/cache_asset_count.dart';
import '../../data/nosql/cache_unsubmitted_activity_facility.dart';
import '../../model/activity_facility/activity_facility.dart';
import '../../model/activity_facility_workflow/activity_facility_workflow.dart';
import '../../repositories/activity_facility_repo.dart';
import '../../repositories/app_init_repo.dart';
import '../../utils/utils.dart';
import '../home/resume_store.dart';
import 'installation_item.dart';

enum InstallationSort { newest, oldest, name, place }

/// Filter category keys.
abstract final class InstallationFilter {
  static const project = 'project';
  static const district = 'district';
  static const block = 'block';
  static const date = 'date';

  /// Date options (days back).
  static const dates = {'7': 7, '30': 30, '92': 92};

  /// Sent as the only boundary code when the picked blocks all lie outside
  /// the picked districts: matches no facility, so the list is empty.
  static const noMatch = '__NO_MATCH__';
}

/// Search text, sort and filters shared by all tabs.
class InstallationQuery {
  const InstallationQuery({this.text = '', this.sort = InstallationSort.newest, this.filters = const {}});

  final String text;
  final InstallationSort sort;
  final Map<String, Set<String>> filters;

  int get filterCount => filters.values.fold(0, (a, v) => a + v.length);
  bool get isEmpty => text.trim().isEmpty && filterCount == 0;

  /// activities/_search `sort_by`: last change (newest / oldest), end user
  /// (facility) name A–Z, or place (district) A–Z.
  String get serverSortBy => switch (sort) {
    InstallationSort.name => 'facilityName',
    InstallationSort.place => 'districtName',
    _ => 'lastModifiedTime',
  };

  String get serverDirection => switch (sort) {
    InstallationSort.newest => 'DESC',
    _ => 'ASC',
  };

  /// activities/_search `boundaryCodes`. District and block filters must
  /// both hold: with blocks picked, only those inside a picked district
  /// (the server ORs the codes it gets).
  List<String>? get serverBoundaryCodes {
    final d = filters[InstallationFilter.district] ?? const <String>{};
    final b = filters[InstallationFilter.block] ?? const <String>{};
    if (b.isEmpty) return d.isEmpty ? null : (d.toList()..sort());
    if (d.isEmpty) return b.toList()..sort();
    final inside = b.where((x) => d.any((y) => x.startsWith('${y}_'))).toList()..sort();
    return inside.isEmpty ? const [InstallationFilter.noMatch] : inside;
  }

  /// activities/_search `projectIds`.
  List<String>? get serverProjectIds {
    final p = filters[InstallationFilter.project] ?? const <String>{};
    return p.isEmpty ? null : (p.toList()..sort());
  }

  /// Days back of the Date filter (the widest picked), or null.
  int? get dateDays {
    final dates = filters[InstallationFilter.date] ?? const <String>{};
    if (dates.isEmpty) return null;
    return dates.map((d) => InstallationFilter.dates[d] ?? 0).reduce((a, b) => a > b ? a : b);
  }

  /// activities/_search `assignedFrom`: installations assigned within
  /// [dateDays] (the activity facility's created_time).
  int? assignedFrom([DateTime? now]) {
    final days = dateDays;
    if (days == null) return null;
    return (now ?? DateTime.now()).subtract(Duration(days: days)).millisecondsSinceEpoch;
  }

  /// Changes when the filters sent to the server change (the list reloads).
  String get serverFilterKey =>
      '${serverBoundaryCodes?.join(',')}|${serverProjectIds?.join(',')}|$dateDays';

  InstallationQuery copyWith({String? text, InstallationSort? sort, Map<String, Set<String>>? filters}) =>
      InstallationQuery(text: text ?? this.text, sort: sort ?? this.sort, filters: filters ?? this.filters);
}

/// One tab's records, loaded page by page from activities/_search (offline:
/// from the phone). Pending Approval also lists reports saved on the phone
/// and not sent yet ("Waiting to sync"), like the old Draft page.
class InstallationsTabData extends ChangeNotifier {
  InstallationsTabData({required this.isar, required this.tab, required this.type});

  final Isar isar;
  final InstallationTab tab;
  final USER_TYPES type;

  final List<ActivityFacilityWorkflow> _items = [];

  /// The server's last first page (from the phone), shown in the server's
  /// order while its new page is on its way (activities/_search can take
  /// seconds); empty once the server answers.
  List<ActivityFacilityWorkflow> _saved = const [];
  Set<String> localIds = {};
  Map<String, double> progress = {};
  bool loading = false;
  bool loadingMore = false;
  bool hasMore = false;
  bool fromCache = false;
  bool failed = false;
  int? total;
  int? _serverTotal;
  int _offset = 0;
  int _gen = 0;
  bool _disposed = false;

  List<String> get _statuses => statusesFor(tab, type);

  /// True when the list was not loaded for the current search yet (only its
  /// count was): the page loads it when the tab is opened.
  bool needsLoad = true;

  Future<void> reload(InstallationQuery q) async {
    final gen = ++_gen;
    needsLoad = false;
    loading = true;
    loadingMore = false;
    failed = false;
    _notify();
    _items.clear();
    _saved = const [];
    _offset = 0;
    fromCache = false;
    if (tab != InstallationTab.pending && q.isEmpty) unawaited(_showSaved(q, gen));
    await _fetch(q, gen);
    _saved = const [];
  }

  String _firstPageKey(InstallationQuery q) =>
      'new_ui_first_page|${type.name}|${tab.name}|${q.serverSortBy}|${q.serverDirection}';

  /// Remembers the server's first page (ids in its order, and its total) for
  /// [_showSaved]. Only for the plain list: no search text or filters.
  Future<void> _rememberFirstPage(InstallationQuery q) async {
    if (tab == InstallationTab.pending || !q.isEmpty || fromCache) return;
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setStringList(_firstPageKey(q), [
        '${total ?? ''}',
        for (final e in _items.take(ActivityFacilityRepository.defaultPageSize)) e.activityFacility.id,
      ]);
    } catch (_) {}
  }

  /// Shows the server's last first page at once, read from the cards saved
  /// on the phone; the server's new page replaces it.
  Future<void> _showSaved(InstallationQuery q, int gen) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final saved = prefs.getStringList(_firstPageKey(q));
      if (saved == null || saved.length < 2) return;
      final r = await ActivityFacilityRepository(isar).fetchByWorkflowPaginated(
        body: _body(q),
        workflowStatuses: _statuses,
        sortDirection: q.serverDirection,
        cacheOnly: true,
        limit: 1 << 30,
      );
      final byId = {for (final e in r.items) e.activityFacility.id: e};
      final page = [for (final id in saved.skip(1)) if (byId[id] != null) byId[id]!];
      if (gen != _gen || !loading || _items.isNotEmpty || page.isEmpty) return;
      _saved = page;
      total ??= int.tryParse(saved.first);
      _notify();
    } catch (_) {
      // Nothing saved yet: the spinner stays until the server answers.
    }
  }

  /// Only the tab's number (a `limit=0` search, no records), for tabs not on
  /// screen; the list waits until the tab is opened ([needsLoad]).
  Future<void> refreshCount(InstallationQuery q) async {
    final gen = ++_gen;
    needsLoad = true;
    loading = false;
    loadingMore = false;
    failed = false;
    _items.clear();
    _offset = 0;
    hasMore = false;
    fromCache = false;
    final body = _body(q);
    int? n;
    try {
      n =
          tab == InstallationTab.pending
              ? await _serverCount(body)
              : await ActivityFacilityRepository(isar).countByWorkflow(body: body, workflowStatuses: _statuses);
    } catch (_) {
      n = null;
    }
    if (gen != _gen) return;
    if (tab == InstallationTab.pending) _serverTotal = n;
    total = n ?? total;
    _notify();
  }

  Future<void> loadMore(InstallationQuery q) async {
    if (loading || loadingMore || !hasMore || needsLoad) return;
    loadingMore = true;
    _notify();
    await _fetch(q, _gen);
  }

  ActivityFacilitySearchModel _body(InstallationQuery q) => ActivityFacilitySearchModel(
    tenantId: envConfig.variables.tenantId,
    facilityName: q.text.trim().isEmpty ? null : q.text.trim(),
    sortBy: q.serverSortBy,
    boundaryCodes: q.serverBoundaryCodes,
    projectIds: q.serverProjectIds,
    assignedFrom: q.assignedFrom(),
  );

  /// Every change to the tab waits until the reply is known to belong to the
  /// latest [reload] ([gen]): a slow reply for an older search must not move
  /// the offset, count or "more" flag of the newer one.
  Future<void> _fetch(InstallationQuery q, int gen) async {
    final body = _body(q);
    try {
      final first = _items.isEmpty;
      if (!await _page(q, body, gen)) return;
      if (first) unawaited(_rememberFirstPage(q));
      // Offline: the rest of the saved copy in one read (no server try), so
      // sort, filters, their options and the count see every saved card.
      if (fromCache && hasMore && !await _page(q, body, gen, rest: true)) return;
      // Chips ("Waiting to sync", "In progress") need the phone's state.
      if (tab == InstallationTab.assigned || tab == InstallationTab.pending) await _readLocal();
      if (gen != _gen) return;
      if (tab == InstallationTab.pending) total = _pendingCount();
    } catch (_) {
      if (gen != _gen) return;
      failed = _items.isEmpty;
      // Stop asking for more pages (the list asks again on its own when it
      // is short); pull to refresh starts over.
      hasMore = false;
    }
    loading = false;
    loadingMore = false;
    _notify();
  }

  /// Reads the next page, or with [rest] all remaining saved records.
  /// False when a newer [reload] took over.
  Future<bool> _page(InstallationQuery q, ActivityFacilitySearchModel body, int gen, {bool rest = false}) async {
    const all = 1 << 30;
    if (tab == InstallationTab.pending) {
      final r = await UnsubmittedActivityFacilityRepository(isar).fetchPage(
        userType: type.name,
        workflowStatuses: _statuses,
        body: body,
        offset: _offset,
        sortDirection: q.serverDirection,
        cacheOnly: rest ? true : (_offset > 0 ? fromCache : null),
        limit: rest ? all : null,
      );
      final first = _serverTotal == null || _items.isEmpty;
      final server = rest ? _serverTotal : (first ? await _serverCount(body) : _serverTotal);
      if (gen != _gen) return false;
      _offset = r.nextOffset;
      hasMore = r.hasMore;
      fromCache = r.fromCache;
      _serverTotal = server;
      _add(r.items);
    } else {
      final r = await ActivityFacilityRepository(isar).fetchByWorkflowPaginated(
        body: body,
        workflowStatuses: _statuses,
        offset: _offset,
        sortDirection: q.serverDirection,
        cacheOnly: rest || (_offset > 0 && fromCache),
        limit: rest ? all : ActivityFacilityRepository.defaultPageSize,
      );
      if (gen != _gen) return false;
      _offset += r.items.length;
      fromCache = r.fromCache;
      if (_items.isEmpty) total = r.totalCount;
      hasMore = r.items.isNotEmpty && _offset < r.totalCount;
      _add(r.items);
    }
    return true;
  }

  void _add(List<ActivityFacilityWorkflow> page) {
    final seen = _items.map((e) => e.activityFacility.id).toSet();
    _items.addAll(page.where((e) => seen.add(e.activityFacility.id)));
  }

  /// Server count plus reports waiting to sync whose last known status is
  /// outside this tab (e.g. still "assigned" on the server).
  int? _pendingCount() {
    final server = _serverTotal;
    if (server == null) return null;
    final statuses = _statuses.toSet();
    final extra = _items.where((e) => localIds.contains(e.activityFacility.id) && !statuses.contains(e.status)).length;
    return server + extra;
  }

  Future<int?> _serverCount(ActivityFacilitySearchModel body) async {
    try {
      return await ActivityFacilityRemoteRepository().searchByWorkflowCount(body: body, workflowStatuses: _statuses);
    } catch (_) {
      return null;
    }
  }

  Future<void> _readLocal() async {
    final r = await readLocalState(isar, type, _items.map((e) => e.activityFacility.id));
    localIds = r.unsent;
    progress = r.progress;
  }

  /// Records after the filters the phone applies. Online the server already
  /// applied every filter (activities/_search); offline the phone applies
  /// them to the whole saved copy, the same way.
  List<InstallationFacts> visible(InstallationQuery q) {
    final shown = _items.isEmpty && loading ? _saved : _items;
    var list = shown.map(InstallationFacts.new).toList();
    if (fromCache) {
      final f = q.filters;
      bool pass(String key, String v) => (f[key]?.isEmpty ?? true) || f[key]!.contains(v);
      final from = q.assignedFrom();
      list =
          list
              .where(
                (e) =>
                    pass(InstallationFilter.project, e.projectId) &&
                    pass(InstallationFilter.district, e.districtCode) &&
                    pass(InstallationFilter.block, e.blockCode) &&
                    (from == null || (e.assigned?.millisecondsSinceEpoch ?? 0) >= from),
              )
              .toList();
    }
    // Online the server sorted (sort_by); offline the repository sorted the
    // whole saved copy before paging. Re-sorting the loaded cards with the
    // same rule only places reports waiting to sync among them.
    return _sorted(list, q);
  }

  List<InstallationFacts> _sorted(List<InstallationFacts> list, InstallationQuery q) {
    if (!fromCache) return list;
    return list..sort((a, b) => compareActivitiesForSort(a.wf, b.wf, sortBy: q.serverSortBy, sortDirection: q.serverDirection));
  }

  /// Filter choices from the cards loaded (offline: every saved card), used
  /// when `activities/_filter-options` can't be reached.
  List<FilterChoice> localOptions(String key) {
    final m = <String, String>{};
    for (final e in _items.map(InstallationFacts.new)) {
      final (code, name) = switch (key) {
        InstallationFilter.project => (e.projectId, e.project),
        InstallationFilter.district => (e.districtCode, e.district),
        InstallationFilter.block => (e.blockCode, e.block),
        _ => ('', ''),
      };
      if (code.isNotEmpty) m[code] = name.isNotEmpty ? name : code;
    }
    return [for (final e in m.entries) (code: e.key, name: e.value)];
  }

  void _notify() {
    if (!_disposed) notifyListeners();
  }

  @override
  void dispose() {
    _disposed = true;
    super.dispose();
  }
}

/// Reports saved on the phone and not sent, and how far each draft got
/// (steps done per unit type, as the old list worked it out).
Future<({Set<String> unsent, Map<String, double> progress})> readLocalState(
  Isar isar,
  USER_TYPES type,
  Iterable<String> ids,
) async {
  final unsent = await isar.cacheUnsubmittedActivityFacilitys.where().userTypeEqualTo(type.name).findAll();
  final maxSteps = type == USER_TYPES.SUPERVISOR ? 6 : 5;
  // What the hub last showed ("4 of 9 steps done"); the old unit-only
  // estimate below is for reports the hub has not opened on this phone.
  final hub = await ResumeStore().loadProgress(type.name);
  final out = <String, double>{};
  for (final id in ids) {
    if (hub[id] case final p?) {
      out[id] = p;
      continue;
    }
    final rows = await isar.cacheAssetCounts.where().activityFacilityIdEqualTo(id).findAll();
    final best = <String, int>{};
    for (final r in rows) {
      final t = r.assetType.trim().toLowerCase();
      final p = r.progress ?? 0;
      if (p > (best[t] ?? 0)) best[t] = p;
    }
    var sum = 0.0;
    for (final t in const ['inverter', 'battery', 'panel']) {
      sum += (best[t] ?? 0).clamp(0, maxSteps) / maxSteps;
    }
    out[id] = (sum / 3).clamp(0.0, 1.0);
  }
  return (unsent: unsent.map((e) => e.activityFacilityId).toSet(), progress: out);
}
