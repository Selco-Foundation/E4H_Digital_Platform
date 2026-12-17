import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:isar_community/isar.dart';

import '../../lib/model/activity_facility/activity_facility.dart';
import '../../lib/repositories/activity_facility_repo.dart';
import '../../lib/utils/envConfig.dart';
import '../support/offline_isar.dart';

/// Answers every `_search` with [cards] facilities and a [total], counting
/// the requests the app makes.
class SearchAdapter implements HttpClientAdapter {
  SearchAdapter({required this.cards, required this.total});
  final int cards;
  final Object? total;
  final requests = <RequestOptions>[];

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    requests.add(options);
    final limit = int.parse('${options.queryParameters['limit']}');
    final body = {
      'facility': [
        for (var i = 0; i < (limit < cards ? limit : cards); i++)
          {
            'status': 'ASSIGNED_TO_FIELD_STAFF',
            'activityFacility': {
              'id': 'f$i',
              'facility': {'facility_name': 'Beguru $i'},
            },
          },
      ],
      if (total != null) 'totalCount': total,
    };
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
    directory = await Directory.systemTemp.createTemp('search-requests-');
    isar = await openOfflineIsar(directory.path, 'search-requests');
  });
  tearDown(() async {
    if (isar.isOpen) await isar.close();
    await directory.delete(recursive: true);
  });

  Future<(PaginatedActivityFacilities, SearchAdapter)> firstPage({
    required Object? total,
    String? query,
  }) async {
    final adapter = SearchAdapter(cards: 25, total: total);
    final dio = Dio(BaseOptions(baseUrl: 'https://example.test'))
      ..httpClientAdapter = adapter;
    final repo = ActivityFacilityRepository(
      isar,
      remote: ActivityFacilityRemoteRepository(dio: dio),
    );
    final page = await repo.fetchByWorkflowPaginated(
      body: ActivityFacilitySearchModel(facilityName: query),
      workflowStatuses: ['ASSIGNED_TO_FIELD_STAFF'],
    );
    dio.close();
    return (page, adapter);
  }

  test('a search makes one request and uses its totalCount', () async {
    final (page, adapter) = await firstPage(total: 25, query: 'beg');
    expect(adapter.requests, hasLength(1));
    expect(page.items, hasLength(10));
    expect(page.totalCount, 25);
    expect(page.fromCache, isFalse);
  });

  test('clearing the search also makes one request', () async {
    final (page, adapter) = await firstPage(total: 25);
    expect(adapter.requests, hasLength(1));
    expect(page.totalCount, 25);
  });

  test('a totalCount sent as text is read', () async {
    final (page, _) = await firstPage(total: '25');
    expect(page.totalCount, 25);
  });

  test('without totalCount the list still pages on', () async {
    final (page, adapter) = await firstPage(total: null);
    expect(adapter.requests, hasLength(1));
    expect(page.items, hasLength(10));
    // A full page means there may be more, so load-more stays enabled.
    expect(page.totalCount, greaterThan(page.items.length));
  });
}
