import 'package:flutter/foundation.dart';
import 'package:isar_community/isar.dart';

import '../../data/nosql/cache_asset_count.dart';
import '../../data/nosql/cache_unsubmitted_activity_facility.dart';
import '../../model/activity_facility/activity_facility.dart';
import '../../model/activity_facility_workflow/activity_facility_workflow.dart';
import '../../repositories/activity_facility_repo.dart';
import '../../repositories/app_init_repo.dart';
import '../../utils/utils.dart';
import '../new_ui_flags.dart';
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
}

/// Search text, sort and filters shared by all tabs.
class InstallationQuery {
  const InstallationQuery({this.text = '', this.sort = InstallationSort.newest, this.filters = const {}});

  final String text;
  final InstallationSort sort;
  final Map<String, Set<String>> filters;

  int get filterCount => filters.values.fold(0, (a, v) => a + v.length);
  bool get isEmpty => text.trim().isEmpty && filterCount == 0;

  /// The server sorts only by last change, newest or oldest first.
  String get serverDirection => sort == InstallationSort.oldest ? 'ASC' : 'DESC';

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

  Future<void> reload(InstallationQuery q) async {
    final gen = ++_gen;
    loading = true;
    failed = false;
    _notify();
    _items.clear();
    _offset = 0;
    fromCache = false;
    await _fetch(q, gen);
  }

  Future<void> loadMore(InstallationQuery q) async {
    if (loading || loadingMore || !hasMore) return;
    loadingMore = true;
    _notify();
    await _fetch(q, _gen);
  }

  Future<void> _fetch(InstallationQuery q, int gen) async {
    final body = ActivityFacilitySearchModel(
      tenantId: envConfig.variables.tenantId,
      facilityName: q.text.trim().isEmpty ? null : q.text.trim(),
    );
    try {
      List<ActivityFacilityWorkflow> page;
      if (tab == InstallationTab.pending) {
        final r = await UnsubmittedActivityFacilityRepository(isar).fetchPage(
          userType: type.name,
          workflowStatuses: _statuses,
          body: body,
          offset: _offset,
          sortDirection: q.serverDirection,
          cacheOnly: _offset > 0 ? fromCache : null,
        );
        page = r.items;
        _offset = r.nextOffset;
        hasMore = r.hasMore;
        fromCache = r.fromCache;
        if (_serverTotal == null || _items.isEmpty) _serverTotal = await _serverCount(body);
      } else {
        final r = await ActivityFacilityRepository(isar).fetchByWorkflowPaginated(
          body: body,
          workflowStatuses: _statuses,
          offset: _offset,
          sortDirection: q.serverDirection,
        );
        page = r.items;
        _offset += r.items.length;
        fromCache = r.fromCache;
        if (_items.isEmpty) total = r.totalCount;
        hasMore = r.items.isNotEmpty && _offset < r.totalCount;
      }
      if (gen != _gen) return;
      final seen = _items.map((e) => e.activityFacility.id).toSet();
      _items.addAll(page.where((e) => seen.add(e.activityFacility.id)));
      // Chips ("Waiting to sync", "In progress") need the phone's state.
      if (tab == InstallationTab.assigned || tab == InstallationTab.pending) await _readLocal();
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

  /// Records after the phone-side filters and sorts the server lacks.
  List<InstallationFacts> visible(InstallationQuery q) {
    var list = _items.map(InstallationFacts.new).toList();
    if (!kNewUiDummyBackend) return list;
    // DUMMY-BACKEND: project/district/block/date filters run on loaded pages
    // only (activities/_search has no such filters yet).
    final f = q.filters;
    bool pass(String key, String v) => (f[key]?.isEmpty ?? true) || f[key]!.contains(v);
    list =
        list
            .where(
              (e) =>
                  pass(InstallationFilter.project, e.project) &&
                  pass(InstallationFilter.district, e.district) &&
                  pass(InstallationFilter.block, e.block),
            )
            .toList();
    final dates = f[InstallationFilter.date] ?? const {};
    if (dates.isNotEmpty) {
      final days = dates.map((d) => InstallationFilter.dates[d] ?? 0).reduce((a, b) => a > b ? a : b);
      final from = DateTime.now().subtract(Duration(days: days));
      list = list.where((e) => e.start != null && e.start!.isAfter(from)).toList();
    }
    // DUMMY-BACKEND: name / place sort on loaded pages (server sorts by last change only).
    if (q.sort == InstallationSort.name) {
      list.sort((a, b) => a.name.toLowerCase().compareTo(b.name.toLowerCase()));
    } else if (q.sort == InstallationSort.place) {
      list.sort((a, b) => '${a.district}${a.block}'.compareTo('${b.district}${b.block}'));
    }
    return list;
  }

  /// Filter options from what is loaded.
  // DUMMY-BACKEND: filter option lists (no filter-options API yet).
  Set<String> optionValues(String key) => {
    for (final e in _items.map(InstallationFacts.new))
      switch (key) {
        InstallationFilter.project => e.project,
        InstallationFilter.district => e.district,
        InstallationFilter.block => e.block,
        _ => '',
      },
  }..remove('');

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
  final out = <String, double>{};
  for (final id in ids) {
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
