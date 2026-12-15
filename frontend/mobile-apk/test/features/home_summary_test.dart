import 'dart:io';

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:selco/data/api_interceptors.dart';
import 'package:isar_community/isar.dart';
import 'package:selco/data/nosql/cache_unsubmitted_activity_facility.dart';
import 'package:selco/features/home/home_counts.dart';
import 'package:selco/features/home/home_summary.dart';
import 'package:selco/utils/envConfig.dart';
import 'package:selco/utils/utils.dart';

import '../support/offline_isar.dart';

/// Reply shape from frontend-integration-curls.md (activities/_summary).
const _reply = {
  'total': 42,
  'projectCount': 3,
  'statusCounts': {
    'ASSIGNED_TO_FIELD_STAFF': 6,
    'ASSIGNED_TO_FIELD_SUPERVISOR': 4,
    'SUBMITTED_BY_FIELD_STAFF': 5,
    'APPROVED_BY_SUPERVISOR': 7,
    'SUBMITTED_BY_SUPERVISOR': 2,
    'PENDING_APPROVAL_FLAGGED_FOR_QC': 1,
    'APPROVED_BY_QC_SPOC': 12,
    'REJECTED_BY_FIELD_SUPERVISOR': 1,
    'REJECTED_BY_QC_SPOC': 1,
  },
};

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  late Directory dir;
  late Isar isar;

  setUpAll(() async {
    await envConfig.initialize();
    await initializeOfflineIsar();
  });

  setUp(() async {
    dir = await Directory.systemTemp.createTemp('home-summary');
    isar = await Isar.open([CacheUnsubmittedActivityFacilitySchema], directory: dir.path, name: 'home', inspector: false);
  });

  tearDown(() async {
    await isar.close(deleteFromDisk: true);
    await dir.delete(recursive: true);
  });

  Future<InstallationSummary> summary() async => InstallationSummary.fromJson(_reply);

  test('field staff Home cards sum the same statuses as their tabs', () async {
    final c = await fetchInstallationCounts(isar, USER_TYPES.FIELD_STAFF, summary: summary);
    expect(c.assigned, 10); // both assigned statuses (old New Report)
    expect(c.forReview, isNull);
    expect(c.pending, 5);
    expect(c.approved, 22); // approved by supervisor + QC, submitted by supervisor, flagged
    expect(c.rejected, 2);
    expect(c.projects, 3);
    expect(c.due, 10);
  });

  test('supervisor Home cards', () async {
    final c = await fetchInstallationCounts(isar, USER_TYPES.SUPERVISOR, summary: summary);
    expect(c.assigned, 10);
    expect(c.forReview, 5);
    expect(c.pending, 3); // submitted by supervisor + flagged for QC
    expect(c.approved, 12);
    expect(c.rejected, 1);
    expect(c.due, 15);
  });

  test('AMC summary reply', () {
    final a = AmcSummary.fromJson(const {
      'due': 8,
      'assigned': 5,
      'delayed': 3,
      'pendingApproval': 4,
      'pendingCode': 2,
      'rejected': 1,
      'approved': 10,
    });
    expect([a.due, a.assigned, a.delayed, a.pendingApproval, a.pendingCode, a.rejected, a.approved], [8, 5, 3, 4, 2, 1, 10]);
  });

  test('AMC rows follow the lists, not the DRAFT-inclusive assigned total', () {
    // Real dev reply, 14 Dec.
    final a = AmcSummary.fromJson(const {
      'due': 3, 'assigned': 45, 'delayed': 5, 'pendingApproval': 0,
      'pendingCode': 3, 'rejected': 0, 'approved': 3,
      'statusCounts': {'APPROVED': 3, 'DRAFT': 42, 'EXPIRED': 1, 'PENDING_OTP_APPROVAL': 3, 'SCHEDULED': 3},
    });
    expect([a.due, a.assigned, a.delayed, a.pendingApproval, a.pendingCode, a.rejected, a.approved], [3, 3, 5, 0, 3, 0, 3]);
  });

  test('a refused summary is not retried and does not refresh the login', () async {
    resetSummaryRefusals();
    final adapter = _RefusingAdapter();
    final dio = Dio(BaseOptions(baseUrl: 'https://example.test/'))..httpClientAdapter = adapter;

    await expectLater(fetchAmcSummary(client: dio), throwsA(isA<DioException>()));
    expect(adapter.calls, 1);
    expect(adapter.lastExtra?[suppressSessionExpiryExtraKey], isTrue);

    // Next Home visit: no second call, straight to the fallback.
    await expectLater(fetchAmcSummary(client: dio), throwsA(isA<SummaryUnavailable>()));
    expect(adapter.calls, 1);

    resetSummaryRefusals();
    await expectLater(fetchAmcSummary(client: dio), throwsA(isA<DioException>()));
    expect(adapter.calls, 2);
  });
}

class _RefusingAdapter implements HttpClientAdapter {
  int calls = 0;
  Map<String, dynamic>? lastExtra;

  @override
  Future<ResponseBody> fetch(RequestOptions options, Stream<List<int>>? requestStream, Future<void>? cancelFuture) async {
    calls++;
    lastExtra = options.extra;
    return ResponseBody.fromString('{"Errors":[{"code":"CustomException"}]}', 401, headers: {
      Headers.contentTypeHeader: [Headers.jsonContentType],
    });
  }

  @override
  void close({bool force = false}) {}
}
