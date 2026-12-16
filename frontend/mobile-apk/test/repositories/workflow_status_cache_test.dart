import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:isar_community/isar.dart';

import '../../lib/data/nosql/cache_activity_facility_workflow.dart';
import '../../lib/model/activity_facility/activity_facility.dart';
import '../../lib/repositories/activity_facility_repo.dart';
import '../../lib/repositories/workflow_status_cache.dart';
import '../../lib/utils/envConfig.dart';
import '../support/offline_isar.dart';
import 'offline_search_test.dart' as offline;

const assigned = 'ASSIGNED_TO_FIELD_STAFF';
const submitted = 'SUBMITTED_BY_FIELD_STAFF';

class ReplyAdapter implements HttpClientAdapter {
  ReplyAdapter(this.body);
  final Object body;
  Object? lastRequest;

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    lastRequest = options.data;
    return ResponseBody.fromString(
      jsonEncode(body),
      200,
      headers: {
        Headers.contentTypeHeader: [Headers.jsonContentType],
      },
    );
  }

  @override
  void close({bool force = false}) {}
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  late Directory directory;
  late Isar isar;
  setUpAll(initializeOfflineIsar);
  setUp(() async {
    FlutterSecureStorage.setMockInitialValues({});
    await envConfig.initialize();
    directory = await Directory.systemTemp.createTemp('workflow-status-');
    isar = await openOfflineIsar(directory.path, 'workflow-status');
  });
  tearDown(() async {
    if (isar.isOpen) await isar.close();
    await directory.delete(recursive: true);
  });

  group('workflowStatusFromResponse', () {
    final reply = {
      'facility': [
        {'status': submitted},
      ],
    };

    test('reads the status from bytes, text or a map', () {
      expect(
        workflowStatusFromResponse(utf8.encode(jsonEncode(reply))),
        submitted,
      );
      expect(workflowStatusFromResponse(jsonEncode(reply)), submitted);
      expect(workflowStatusFromResponse(reply), submitted);
    });

    test('returns null when the reply has no status', () {
      expect(workflowStatusFromResponse(null), isNull);
      expect(workflowStatusFromResponse(<int>[]), isNull);
      expect(workflowStatusFromResponse('not json'), isNull);
      expect(workflowStatusFromResponse({'facility': []}), isNull);
      expect(
        workflowStatusFromResponse({
          'facility': [
            {'status': '  '},
          ],
        }),
        isNull,
      );
    });
  });

  test(
    'updateActivityFacilityWorkflow returns the new status from the reply',
    () async {
      final dio = Dio(BaseOptions(baseUrl: 'https://example.test'))
        ..httpClientAdapter = ReplyAdapter({
          'facility': [
            {'status': submitted},
          ],
        });
      final repository = ActivityFacilityRemoteRepository(dio: dio);
      expect(
        await repository.updateActivityFacilityWorkflow(
          activityFacilityId: 'x',
          action: 'SUBMIT_REPORT_A',
        ),
        submitted,
      );
      dio.close();
    },
  );

  test(
    'the invoice number goes at the top level of the submit request',
    () async {
      final adapter = ReplyAdapter({'facility': []});
      final dio = Dio(BaseOptions(baseUrl: 'https://example.test'))
        ..httpClientAdapter = adapter;
      final repository = ActivityFacilityRemoteRepository(dio: dio);
      await repository.updateActivityFacilityWorkflow(
        activityFacilityId: 'x',
        action: 'SUBMIT_REPORT_A',
        invoiceNumber: 'INV-30981',
      );
      final body = adapter.lastRequest as Map<String, dynamic>;
      expect(body['invoiceNumber'], 'INV-30981');
      expect(
        (body['workflow'] as Map).containsKey('additionalDetails'),
        isFalse,
      );

      // Approve / reject calls carry no invoice number.
      await repository.updateActivityFacilityWorkflow(
        activityFacilityId: 'x',
        action: 'APPROVE',
      );
      expect(
        (adapter.lastRequest as Map).containsKey('invoiceNumber'),
        isFalse,
      );
      dio.close();
    },
  );

  group('offline lists after the server accepts a report', () {
    late offline.ActivityRemote remote;
    late ActivityFacilityRepository repo;

    Future<List<String>> offlineIds(String status, {String query = ''}) async {
      remote.error = offline.failure();
      final page = await repo.fetchByWorkflowPaginated(
        body: ActivityFacilitySearchModel(facilityName: query),
        workflowStatuses: [status],
        limit: 50,
      );
      expect(page.fromCache, isTrue);
      return page.items.map((e) => e.activityFacility.id).toList();
    }

    setUp(() async {
      remote =
          offline.ActivityRemote()
            ..items = [
              offline.activity('x', 'Facility X', 1),
              offline.activity('y', 'Facility Y', 2),
            ];
      repo = ActivityFacilityRepository(isar, remote: remote);
      // Loaded online, so both cards are cached as assigned.
      await repo.fetchByWorkflowPaginated(
        body: ActivityFacilitySearchModel(),
        workflowStatuses: [assigned],
      );
    });

    test(
      'a submitted facility leaves New Report and shows as submitted',
      () async {
        await applyWorkflowStatusToCache(
          isar,
          activityFacilityId: 'x',
          status: submitted,
        );

        expect(await offlineIds(assigned), ['y']);
        expect(await offlineIds(assigned, query: 'facility x'), isEmpty);
        expect(await offlineIds(submitted), ['x']);
      },
    );

    test('an unknown new status removes the cached card', () async {
      await applyWorkflowStatusToCache(isar, activityFacilityId: 'x');

      expect(await offlineIds(assigned), ['y']);
      expect(await offlineIds(submitted), isEmpty);
      expect(
        await isar.cacheActivityFacilityWorkflows
            .where()
            .activityFacilityIdEqualTo('x')
            .count(),
        0,
      );
    });

    test('a facility that is not cached is ignored', () async {
      await applyWorkflowStatusToCache(
        isar,
        activityFacilityId: 'missing',
        status: submitted,
      );

      expect(await offlineIds(assigned), unorderedEquals(['x', 'y']));
    });
  });
}
