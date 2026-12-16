import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:isar_community/isar.dart';
import 'package:selco/data/nosql/cache_add_new_asset.dart';
import 'package:selco/features/amc/amc_data.dart';
import 'package:selco/features/amc/amc_item.dart';
import 'package:selco/model/scheduled_visit/scheduled_visit.dart';
import 'package:selco/repositories/scheduled_visit_repo.dart';

import '../support/offline_isar.dart';

class _FakeServer {
  _FakeServer(this.all);

  final List<ScheduledVisit> all;
  final calls = <(List<String>, int, String?)>[];

  Future<PaginatedScheduledVisits> fetch({
    required List<String> statuses,
    String? facilityName,
    String? sortDirection,
    int offset = 0,
  }) async {
    calls.add((statuses, offset, sortDirection));
    const limit = ScheduledVisitRepository.defaultPageSize;
    return PaginatedScheduledVisits(items: all.skip(offset).take(limit).toList(), totalCount: all.length);
  }
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  late Directory dir;
  late Isar isar;

  setUpAll(initializeOfflineIsar);

  setUp(() async {
    dir = await Directory.systemTemp.createTemp('amc-list');
    isar = await Isar.open([CacheAddNewAssetSchema], directory: dir.path, name: 'amc-list', inspector: false);
  });

  tearDown(() async {
    await isar.close(deleteFromDisk: true);
    await dir.delete(recursive: true);
  });

  test('each tab lists the statuses of its old AMC list', () {
    expect(amcStatusesFor(AmcTab.assigned), ['SCHEDULED']);
    expect(amcStatusesFor(AmcTab.pendingCode), ['PENDING_OTP_APPROVAL']);
    expect(amcStatusesFor(AmcTab.pending), ['PENDING_APPROVAL']);
    expect(amcStatusesFor(AmcTab.rejected), ['REJECTED']);
    expect(amcStatusesFor(AmcTab.approved), ['APPROVED']);
  });

  test('card status: scheduled is New until a form is saved', () {
    const v = ScheduledVisit(id: 'v1', status: 'SCHEDULED');
    expect(amcStatusOf(v, started: false), AmcStatus.fresh);
    expect(amcStatusOf(v, started: true), AmcStatus.inProgress);
    expect(amcStatusOf(const ScheduledVisit(status: 'PENDING_OTP_APPROVAL'), started: true), AmcStatus.pendingCode);
    expect(amcStatusOf(const ScheduledVisit(status: 'REJECTED'), started: false), AmcStatus.rejected);
  });

  test('tab loads page by page with the server sort', () async {
    final repo = _FakeServer([for (var i = 0; i < 15; i++) ScheduledVisit(id: 'v$i', status: 'REJECTED')]);
    final data = AmcTabData(isar: isar, tab: AmcTab.rejected, fetch: repo.fetch);

    await data.reload(const AmcQuery(oldest: true));
    expect(data.items.length, 10);
    expect(data.total, 15);
    expect(data.hasMore, isTrue);

    await data.loadMore(const AmcQuery(oldest: true));
    expect(data.items.length, 15);
    expect(data.hasMore, isFalse);
    expect(repo.calls.map((c) => c.$2), [0, 10]);
    expect(repo.calls.every((c) => c.$1.single == 'REJECTED' && c.$3 == 'ASC'), isTrue);
  });
}
