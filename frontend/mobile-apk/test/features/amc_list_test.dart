import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:isar_community/isar.dart';
import 'package:selco/data/nosql/cache_add_new_asset.dart';
import 'package:selco/features/amc/amc_data.dart';
import 'package:selco/features/amc/amc_item.dart';
import 'package:selco/model/activity_facility/activity_facility.dart';
import 'package:selco/model/scheduled_visit/scheduled_visit.dart';
import 'package:selco/repositories/scheduled_visit_repo.dart';

import '../support/offline_isar.dart';

class _FakeServer {
  _FakeServer(this.all);

  final List<ScheduledVisit> all;
  final calls = <(List<String>, int, DateTime?, bool, List<String>?)>[];

  Future<PaginatedScheduledVisits> fetch({
    required List<String> statuses,
    String? facilityName,
    String? sortDirection,
    int offset = 0,
    DateTime? scheduledFrom,
    DateTime? scheduledTo,
    bool delayed = false,
    List<String>? districts,
    List<String>? blocks,
  }) async {
    calls.add((statuses, offset, scheduledFrom, delayed, districts));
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
    expect(amcStatusesFor(AmcTab.delayed), ['SCHEDULED']);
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

  test('tab loads page by page in the server order', () async {
    final repo = _FakeServer([for (var i = 0; i < 15; i++) ScheduledVisit(id: 'v$i', status: 'REJECTED')]);
    final data = AmcTabData(isar: isar, tab: AmcTab.rejected, fetch: repo.fetch);

    await data.reload(const AmcQuery(districts: {'India_Karnataka_Udupi'}));
    expect(data.items.length, 10);
    expect(data.total, 15);
    expect(data.hasMore, isTrue);

    await data.loadMore(const AmcQuery(districts: {'India_Karnataka_Udupi'}));
    expect(data.items.length, 15);
    expect(data.hasMore, isFalse);
    expect(repo.calls.map((c) => c.$2), [0, 10]);
    expect(repo.calls.every((c) => c.$1.single == 'REJECTED' && c.$5!.single == 'India_Karnataka_Udupi'), isTrue);
    expect(data.items.first.id, 'v0'); // no sort picked: server order
  });

  test('Assigned asks for visits due from today, Delayed for overdue ones', () async {
    final repo = _FakeServer(const []);
    await AmcTabData(isar: isar, tab: AmcTab.assigned, fetch: repo.fetch).reload(const AmcQuery());
    await AmcTabData(isar: isar, tab: AmcTab.delayed, fetch: repo.fetch).reload(const AmcQuery());
    final n = DateTime.now();
    expect(repo.calls[0].$3, DateTime(n.year, n.month, n.day));
    expect(repo.calls[0].$4, isFalse);
    expect(repo.calls[1].$3, isNull);
    expect(repo.calls[1].$4, isTrue);
  });

  test('Due date filter: per tab server dates, other tabs empty', () {
    final now = DateTime(2026, 12, 21, 15);
    final today = DateTime(2026, 12, 21);
    expect(amcDateRule(AmcTab.pending, {AmcDue.week}, now), isNull);
    expect(amcDateRule(AmcTab.assigned, {AmcDue.delayed}, now), isNull);
    expect(amcDateRule(AmcTab.delayed, {AmcDue.week}, now), isNull);
    final week = amcDateRule(AmcTab.assigned, {AmcDue.week}, now)!;
    expect(week.from, today);
    expect(week.to, DateTime(2026, 12, 29).subtract(const Duration(milliseconds: 1)));
    expect(amcDateRule(AmcTab.delayed, {AmcDue.delayed}, now)!.delayed, isTrue);
    // What the server accepts: a start date goes with end date 0; a real
    // end date is applied on the phone; Delayed sends only `delayed`.
    final newTab = amcServerDates(amcDateRule(AmcTab.assigned, const {}, now)!);
    expect((newTab.from, newTab.to?.millisecondsSinceEpoch, newTab.phoneTo), (today, 0, null));
    final newWeek = amcServerDates(week);
    expect((newWeek.from, newWeek.to?.millisecondsSinceEpoch, newWeek.phoneTo), (today, 0, week.to));
    final lateWeek = amcServerDates(amcDateRule(AmcTab.delayed, {AmcDue.delayed, AmcDue.week}, now)!);
    expect((lateWeek.from, lateWeek.to, lateWeek.delayed, lateWeek.phoneTo), (null, null, true, null));
    // Offline, end date 0 means no end.
    final v = ScheduledVisit(id: 'x', scheduledDate: DateTime(2027, 6, 1));
    expect(matchesVisitCriteria(v, scheduledFrom: today, scheduledTo: amcNoEndDate), isTrue);
    // "This month" wins over "this week": today + 31 days, end of day.
    expect(
      amcDateRule(AmcTab.assigned, {AmcDue.week, AmcDue.month}, now)!.to,
      DateTime(2027, 1, 22).subtract(const Duration(milliseconds: 1)),
    );
  });

  test('sorts loaded visits by due date, name and place', () {
    ScheduledVisit v(String id, String name, int day, String place) => ScheduledVisit(
      id: id,
      scheduledDate: DateTime(2026, 12, day),
      facility: Facility()
        ..facilityName = name
        ..boundaryCode = 'India_Karnataka_${place}_B_$id',
    );
    final l = [v('a', 'Kota', 9, 'Udupi'), v('b', 'Byndoor', 3, 'Shivamogga'), v('c', 'Hebri', 6, 'Udupi')];
    expect(sortAmcVisits(l, AmcSort.dueSoonest).map((e) => e.id), ['b', 'c', 'a']);
    expect(sortAmcVisits(l, AmcSort.dueLatest).map((e) => e.id), ['a', 'c', 'b']);
    expect(sortAmcVisits(l, AmcSort.name).map((e) => e.id), ['b', 'c', 'a']);
    expect(sortAmcVisits(l, AmcSort.place).map((e) => e.id), ['b', 'c', 'a']);
  });

  test('Delayed chip for overdue scheduled visits; codes for the filters', () {
    final now = DateTime(2026, 12, 21, 9);
    final f = AmcFacts(
      ScheduledVisit(
        status: 'SCHEDULED',
        scheduledDate: DateTime(2026, 12, 20, 18),
        facility: Facility()..boundaryCode = 'India_Karnataka_Udupi_Kundapura_F1',
      ),
    );
    expect(f.late(now), isTrue);
    expect(f.dueToday(now), isFalse);
    expect(f.daysToDue(now), -1);
    expect(f.districtCode, 'India_Karnataka_Udupi');
    expect(f.blockCode, 'India_Karnataka_Udupi_Kundapura');
    expect(amcCardChip(AmcStatus.fresh, late: true).$1.key, 'NEW_UI_STATUS_DELAYED');
    expect(amcCardChip(AmcStatus.pending, late: true).$1, amcChipOf(AmcStatus.pending).$1);
  });

  test("system type and capacity come from the visit's additionalDetails first", () {
    final design = FacilityDetails()
      ..systemType = 'DC'
      ..solar_solution_design_type = 'CUSTOM';
    final sent = AmcFacts(ScheduledVisit(
      facility: Facility()..facilityDetails = design,
      additionalDetails: {'systemType': 'HYBRID', 'totalSystemCapacity': '5', 'solarSolutionDesignType': 'PHC_X'},
    ));
    expect(sent.systemType, 'HYBRID');
    expect(sent.capacity, '5');
    expect(sent.solutionDesign, 'PHC_X');
    final old = AmcFacts(ScheduledVisit(facility: Facility()..facilityDetails = design));
    expect(old.systemType, 'DC');
    expect(old.capacity, '');
    expect(old.solutionDesign, 'CUSTOM');
  });

  test('offline copy of the server filters', () {
    final v = ScheduledVisit(
      scheduledDate: DateTime(2026, 12, 10),
      facility: Facility()..boundaryCode = 'India_Karnataka_Udupi_Kundapura_F1',
    );
    expect(matchesVisitCriteria(v, delayed: true, now: DateTime(2026, 12, 21)), isTrue);
    expect(matchesVisitCriteria(v, scheduledFrom: DateTime(2026, 12, 21)), isFalse);
    expect(matchesVisitCriteria(v, districts: ['India_Karnataka_Udupi']), isTrue);
    expect(matchesVisitCriteria(v, districts: ['India_Karnataka_Udup']), isFalse);
    expect(matchesVisitCriteria(v, blocks: ['India_Karnataka_Udupi_Kundapura']), isTrue);
  });
}
