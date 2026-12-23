import 'package:flutter/foundation.dart';
import 'package:isar_community/isar.dart';

import '../../model/scheduled_visit/scheduled_visit.dart';
import '../../repositories/dynamic_form_repo.dart';
import '../../repositories/scheduled_visit_repo.dart';
import 'amc_item.dart';
import 'amc_photo_store.dart';

/// The AMC visit report's MDMS form (same key the old pages used).
const kAmcFormSchema = 'AssetForm.AMC_SCHEDULED_MAINTENANCE';

/// Steps of the AMC report hub (form, photos, code and send).
const kAmcSteps = 3;

/// One page of visits for [statuses] (tests pass a fake).
typedef AmcFetch =
    Future<PaginatedScheduledVisits> Function({
      required List<String> statuses,
      String? facilityName,
      String? sortDirection,
      int offset,
      DateTime? scheduledFrom,
      DateTime? scheduledTo,
      bool delayed,
      List<String>? districts,
      List<String>? blocks,
    });

/// Final prototype sort. The server orders visits itself (pending first,
/// then last change) and ignores the direction, so this sorts the loaded
/// visits on the phone (later pages land in place as they load). A server
/// sort by due date, facility name and place would cover every page.
enum AmcSort { dueSoonest, dueLatest, name, place }

/// Final prototype "Due date" filter values.
abstract final class AmcDue {
  static const delayed = 'delayed';
  static const week = 'week';
  static const month = 'month';
}

/// Search text, sort and filters shared by all AMC tabs.
class AmcQuery {
  const AmcQuery({
    this.text = '',
    this.sort,
    this.districts = const {},
    this.blocks = const {},
    this.due = const {},
  });

  final String text;

  /// Null: the server's order, except Assigned / Delayed, which show the
  /// soonest due first (prototype).
  final AmcSort? sort;
  final Set<String> districts;
  final Set<String> blocks;
  final Set<String> due;

  bool get isEmpty => text.trim().isEmpty && filterCount == 0;
  int get filterCount => districts.length + blocks.length + due.length;

  AmcQuery copyWith({String? text, AmcSort? sort, Set<String>? districts, Set<String>? blocks, Set<String>? due}) =>
      AmcQuery(
        text: text ?? this.text,
        sort: sort ?? this.sort,
        districts: districts ?? this.districts,
        blocks: blocks ?? this.blocks,
        due: due ?? this.due,
      );

  /// Same search on the server (text, filters), so a reload is needed.
  bool sameSearch(AmcQuery o) =>
      text.trim() == o.text.trim() &&
      _same(districts, o.districts) &&
      _same(blocks, o.blocks) &&
      _same(due, o.due);

  static bool _same(Set<String> a, Set<String> b) => a.length == b.length && a.containsAll(b);
}

/// Server date rules for one tab and the Due date filter; null when the
/// filter leaves the tab empty.
/// What the visit search can be sent for [rule]. asset-amc's validator
/// (develop and rectification_dev) refuses every search with a start date
/// unless the end date is 0 (`scheduledDateTo == null || != 0` should read
/// `== 0`), and an end date without a start. So:
/// - Delayed: only `delayed` (every delayed visit is in the past, an end date
///   adds nothing);
/// - a start date goes with end date 0 (no end); a real end date is applied
///   on the phone over the loaded visits ([phoneTo]) until the server is
///   fixed.
({DateTime? from, DateTime? to, bool delayed, DateTime? phoneTo}) amcServerDates(
  ({DateTime? from, DateTime? to, bool delayed}) rule,
) {
  if (rule.delayed) return (from: null, to: null, delayed: true, phoneTo: null);
  if (rule.from == null) return (from: null, to: null, delayed: false, phoneTo: rule.to);
  return (from: rule.from, to: amcNoEndDate, delayed: false, phoneTo: rule.to);
}

/// Sent as `scheduledDateTo: 0`: the server reads 0 as "no end date".
final amcNoEndDate = DateTime.fromMillisecondsSinceEpoch(0);

({DateTime? from, DateTime? to, bool delayed})? amcDateRule(AmcTab tab, Set<String> due, [DateTime? now]) {
  final n = now ?? DateTime.now();
  final today = DateTime(n.year, n.month, n.day);
  final open = tab == AmcTab.assigned || tab == AmcTab.delayed;
  // Due date covers visits still to do (prototype).
  if (due.isNotEmpty && !open) return null;
  DateTime? from = tab == AmcTab.assigned ? today : null;
  DateTime? to;
  var delayed = tab == AmcTab.delayed;
  if (due.isNotEmpty) {
    final days = due.contains(AmcDue.month) ? 31 : due.contains(AmcDue.week) ? 7 : null;
    final past = due.contains(AmcDue.delayed);
    if (tab == AmcTab.assigned && days == null) return null; // only "Delayed"
    if (tab == AmcTab.delayed && !past) return null; // only future ranges
    if (days != null) to = today.add(Duration(days: days + 1)).subtract(const Duration(milliseconds: 1));
    if (past && days == null) delayed = true;
  }
  return (from: from, to: to, delayed: delayed);
}

/// Sorts loaded visits by [sort] (see [AmcSort]).
List<ScheduledVisit> sortAmcVisits(List<ScheduledVisit> l, AmcSort sort) {
  final far = DateTime(9999);
  int byDue(ScheduledVisit a, ScheduledVisit b) => (a.scheduledDate ?? far).compareTo(b.scheduledDate ?? far);
  String name(ScheduledVisit v) => (v.facility?.facilityName ?? '').toLowerCase();
  String place(ScheduledVisit v) {
    final p = AmcFacts(v);
    return '${p.district} ${p.block}'.toLowerCase();
  }

  final out = [...l];
  out.sort(switch (sort) {
    AmcSort.dueSoonest => byDue,
    AmcSort.dueLatest => (a, b) => byDue(b, a),
    AmcSort.name => (a, b) => name(a).compareTo(name(b)),
    AmcSort.place => (a, b) {
      final c = place(a).compareTo(place(b));
      return c != 0 ? c : name(a).compareTo(name(b));
    },
  });
  return out;
}

/// One tab's visits, page by page from asset-amc visit search (offline:
/// from the phone), as the old lists loaded them. On New AMC Report it also
/// knows which visits have a form saved on the phone (Resume) and which
/// failed to send.
class AmcTabData extends ChangeNotifier {
  AmcTabData({required this.isar, required this.tab, AmcFetch? fetch}) : _fetchPage = fetch;

  final Isar isar;
  final AmcTab tab;
  final AmcFetch? _fetchPage;
  late final ScheduledVisitRepository _repo = ScheduledVisitRepository(isar);

  final List<ScheduledVisit> _items = [];
  Set<String> started = {};
  Set<String> failedSend = {};

  /// Share of the report's steps done on the phone (form, photos; the
  /// code-and-send step is never done before sending).
  Map<String, double> progress = {};
  AmcSort? _sort;
  bool loading = false;
  bool loadingMore = false;
  bool hasMore = false;
  bool fromCache = false;
  bool failed = false;
  int? total;
  int _gen = 0;
  bool _disposed = false;

  /// Prototype: Assigned and Delayed show the soonest due first unless
  /// another sort is picked; other tabs keep the server's order.
  /// End of the Due date range the server can't take yet ([amcServerDates]).
  DateTime? _phoneTo;

  List<ScheduledVisit> get _shown {
    final to = _phoneTo;
    if (to == null) return _items;
    return [for (final v in _items) if (v.scheduledDate != null && !v.scheduledDate!.isAfter(to)) v];
  }

  List<AmcFacts> get items {
    final sort = _sort ?? (tab == AmcTab.assigned || tab == AmcTab.delayed ? AmcSort.dueSoonest : null);
    final l = sort == null ? _shown : sortAmcVisits(_shown, sort);
    return [for (final v in l) AmcFacts(v)];
  }

  /// Sort changed: no reload, the loaded visits are sorted again.
  void resort(AmcSort? sort) {
    _sort = sort;
    _notify();
  }

  Future<void> reload(AmcQuery q) async {
    final gen = ++_gen;
    _sort = q.sort;
    _items.clear();
    loading = true;
    failed = false;
    hasMore = false;
    _notify();
    await _fetch(q, gen);
  }

  Future<void> loadMore(AmcQuery q) async {
    if (loading || loadingMore || !hasMore) return;
    loadingMore = true;
    _notify();
    await _fetch(q, _gen);
  }

  Future<void> _fetch(AmcQuery q, int gen) async {
    try {
      final text = q.text.trim();
      final rule = amcDateRule(tab, q.due);
      if (rule == null) {
        // The Due date filter leaves this tab empty.
        fromCache = false;
        total = 0;
        hasMore = false;
        loading = false;
        loadingMore = false;
        _notify();
        return;
      }
      final sent = amcServerDates(rule);
      _phoneTo = sent.phoneTo;
      final r = await (_fetchPage ?? _repo.fetchByWorkflowStatus)(
        statuses: amcStatusesFor(tab),
        facilityName: text.isEmpty ? null : text,
        offset: _items.length,
        scheduledFrom: sent.from,
        scheduledTo: sent.to,
        delayed: sent.delayed,
        districts: q.districts.isEmpty ? null : q.districts.toList(),
        blocks: q.blocks.isEmpty ? null : q.blocks.toList(),
      );
      if (gen != _gen) return;
      final seen = _items.map((e) => e.id).toSet();
      _items.addAll(r.items.where((e) => seen.add(e.id)));
      fromCache = r.fromCache;
      // With an end date applied on the phone the server's count is too big.
      total = _phoneTo != null ? null : r.totalCount;
      hasMore = r.items.isNotEmpty && _items.length < r.totalCount;
      if (tab == AmcTab.assigned || tab == AmcTab.delayed) await _readLocal();
    } catch (_) {
      if (gen != _gen) return;
      failed = _items.isEmpty;
      hasMore = false;
    }
    loading = false;
    loadingMore = false;
    _notify();
  }

  Future<void> _readLocal() async {
    final l = await readAmcLocalState(isar, _items);
    started = l.started;
    failedSend = l.failedSend;
    progress = l.progress;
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

/// What the phone knows about [visits]: form saved (started), a failed
/// send waiting, and the share of report steps done.
Future<({Set<String> started, Set<String> failedSend, Map<String, double> progress})> readAmcLocalState(
  Isar isar,
  Iterable<ScheduledVisit> visits,
) async {
  final forms = AmcDynamicFormRepository();
  final photos = AmcPhotoStore(isar);
  final repo = ScheduledVisitRepository(isar);
  final s = <String>{};
  final f = <String>{};
  final p = <String, double>{};
  for (final v in visits) {
    final id = (v.id ?? '').trim();
    if (id.isEmpty) continue;
    final form = await forms.hasFormForSchema(isar: isar, scheduledVisitId: id, schemaKey: kAmcFormSchema);
    final pics = await photos.hasPhotos(id);
    if (form) s.add(id);
    p[id] = ((form ? 1 : 0) + (pics ? 1 : 0)) / kAmcSteps;
    if (await repo.isFailedScheduledVisitInCache(scheduledVisitId: id)) f.add(id);
  }
  return (started: s, failedSend: f, progress: p);
}

