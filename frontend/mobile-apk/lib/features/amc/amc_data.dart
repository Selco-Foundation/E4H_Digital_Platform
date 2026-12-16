import 'package:flutter/foundation.dart';
import 'package:isar_community/isar.dart';

import '../../model/scheduled_visit/scheduled_visit.dart';
import '../../repositories/dynamic_form_repo.dart';
import '../../repositories/scheduled_visit_repo.dart';
import 'amc_item.dart';

/// The AMC visit report's MDMS form (same key the old pages used).
const kAmcFormSchema = 'AssetForm.AMC_SCHEDULED_MAINTENANCE';

/// One page of visits for [statuses] (tests pass a fake).
typedef AmcFetch =
    Future<PaginatedScheduledVisits> Function({
      required List<String> statuses,
      String? facilityName,
      String? sortDirection,
      int offset,
    });

/// Search text and sort shared by all AMC tabs. The server sorts by last
/// change only, newest or oldest first.
class AmcQuery {
  const AmcQuery({this.text = '', this.oldest = false});

  final String text;
  final bool oldest;

  String get serverDirection => oldest ? 'ASC' : 'DESC';
  bool get isEmpty => text.trim().isEmpty;

  AmcQuery copyWith({String? text, bool? oldest}) => AmcQuery(text: text ?? this.text, oldest: oldest ?? this.oldest);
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
  bool loading = false;
  bool loadingMore = false;
  bool hasMore = false;
  bool fromCache = false;
  bool failed = false;
  int? total;
  int _gen = 0;
  bool _disposed = false;

  List<AmcFacts> get items => [for (final v in _items) AmcFacts(v)];

  Future<void> reload(AmcQuery q) async {
    final gen = ++_gen;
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
      final r = await (_fetchPage ?? _repo.fetchByWorkflowStatus)(
        statuses: amcStatusesFor(tab),
        facilityName: text.isEmpty ? null : text,
        sortDirection: q.serverDirection,
        offset: _items.length,
      );
      if (gen != _gen) return;
      final seen = _items.map((e) => e.id).toSet();
      _items.addAll(r.items.where((e) => seen.add(e.id)));
      fromCache = r.fromCache;
      total = r.totalCount;
      hasMore = r.items.isNotEmpty && _items.length < r.totalCount;
      if (tab == AmcTab.assigned) await _readLocal();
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
    final forms = AmcDynamicFormRepository();
    final s = <String>{};
    final f = <String>{};
    for (final v in _items) {
      final id = (v.id ?? '').trim();
      if (id.isEmpty) continue;
      if (await forms.hasFormForSchema(isar: isar, scheduledVisitId: id, schemaKey: kAmcFormSchema)) s.add(id);
      if (await _repo.isFailedScheduledVisitInCache(scheduledVisitId: id)) f.add(id);
    }
    started = s;
    failedSend = f;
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
