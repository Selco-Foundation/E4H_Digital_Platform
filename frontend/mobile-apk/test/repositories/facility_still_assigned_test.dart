import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import '../../lib/repositories/activity_facility_repo.dart';
import '../../lib/utils/envConfig.dart';
import '../../lib/utils/error_localization.dart';
import '../../lib/utils/utils.dart';

/// A Dio that answers every request with [respond] and records the requests.
Dio fakeDio(
  List<RequestOptions> seen,
  void Function(RequestOptions, RequestInterceptorHandler) respond,
) {
  final dio = Dio(BaseOptions(baseUrl: 'https://example.test'));
  dio.interceptors.add(
    InterceptorsWrapper(
      onRequest: (options, handler) {
        seen.add(options);
        respond(options, handler);
      },
    ),
  );
  return dio;
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(() async => envConfig.initialize());

  group('isStillAssigned', () {
    test('true while the server still lists the facility', () async {
      final seen = <RequestOptions>[];
      final dio = fakeDio(
        seen,
        (o, h) => h.resolve(
          Response(
            requestOptions: o,
            statusCode: 200,
            data: {
              'facility': [
                {'id': 'af-1'},
              ],
            },
          ),
        ),
      );
      final repo = ActivityFacilityRemoteRepository(dio: dio);

      expect(await repo.isStillAssigned('af-1'), isTrue);

      final request = seen.single;
      expect(request.path, 'activity/v1/activities/_search');
      expect(request.queryParameters['includeDeleted'], false);
      final criteria = (request.data as Map)['ActivityFacility'] as Map;
      expect(criteria['ids'], ['af-1']);
      // No status filter: a facility counts as assigned in any status.
      expect(criteria.containsKey('statuses'), isFalse);
    });

    test('false once the server no longer returns it', () async {
      final dio = fakeDio(
        [],
        (o, h) => h.resolve(
          Response(requestOptions: o, statusCode: 200, data: {'facility': []}),
        ),
      );

      expect(
        await ActivityFacilityRemoteRepository(
          dio: dio,
        ).isStillAssigned('af-1'),
        isFalse,
      );
    });

    test('network failures propagate instead of reading as removed', () async {
      final dio = fakeDio(
        [],
        (o, h) => h.reject(
          DioException(
            requestOptions: o,
            type: DioExceptionType.connectionError,
          ),
        ),
      );

      await expectLater(
        ActivityFacilityRemoteRepository(dio: dio).isStillAssigned('af-1'),
        throwsA(isA<DioException>()),
      );
    });
  });

  group('removed facility error', () {
    test(
      'FACILITY_NOT_FOUND from the workflow step shows the removed message',
      () {
        final options = RequestOptions(
          path: 'activity/v1/activities/workflow/update',
        );
        final error = DioException(
          requestOptions: options,
          type: DioExceptionType.badResponse,
          response: Response(
            requestOptions: options,
            statusCode: 400,
            data: {
              'Errors': [
                {
                  'code': 'FACILITY_NOT_FOUND',
                  'message': 'Activity Facility not found with ID: af-1',
                },
              ],
            },
          ),
        );

        expect(
          normalizeFriendlyNetworkErrorMessage(
            DioErrorParser.parse(error).toString(),
          ),
          ErrorKeys.facilityRemoved,
        );
      },
    );

    test(
      'the background check failure keeps its key, not a saved-offline one',
      () {
        final key = errorMessageKey(Exception(ErrorKeys.facilityRemoved));
        expect(key, ErrorKeys.facilityRemoved);
        expect(
          reportErrorKey(key, savedLocally: true),
          ErrorKeys.facilityRemoved,
        );
      },
    );
  });
}
