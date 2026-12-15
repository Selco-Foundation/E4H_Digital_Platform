import 'dart:async';
import 'dart:convert';
import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../lib/blocs/auth/authbloc.dart';
import '../../lib/data/remote_client.dart';
import '../../lib/data/secure_storage/secureStore.dart';
import '../../lib/model/response/responsemodel.dart';
import '../../lib/repositories/auth_repo.dart';
import '../../lib/utils/envConfig.dart';

class _OkAdapter implements HttpClientAdapter {
  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async => ResponseBody.fromString(
    '{}',
    200,
    headers: {
      Headers.contentTypeHeader: [Headers.jsonContentType],
    },
  );

  @override
  void close({bool force = false}) {}
}

UserRequest _user(List<String> roleCodes) => UserRequest(
  id: 1,
  uuid: 'user-1',
  userName: 'field',
  name: 'Field Staff',
  mobileNumber: null,
  emailId: null,
  type: 'EMPLOYEE',
  active: true,
  roles: [
    for (final code in roleCodes)
      Roles(name: code, code: code, tenantId: 'tenant'),
  ],
  tenantId: 'tenant',
);

ResponseModel _session(String token, List<String> roleCodes) => ResponseModel(
  access_token: token,
  token_type: 'bearer',
  refresh_token: 'refresh-$token',
  scope: 'read',
  userRequest: _user(roleCodes),
);

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUp(() async {
    FlutterSecureStorage.setMockInitialValues({});
    await envConfig.initialize();
    // Role-action lookups after an update must not reach the network.
    DioClient().dio.httpClientAdapter = _OkAdapter();
  });
  tearDown(() => AuthRepository.onTokensRefreshed = null);

  test(
    'a saved refresh notifies the app with the new roles in storage',
    () async {
      await SecureStore().setAccessInfo(_session('old', ['AMC_FIELD_STAFF']));
      final refreshDio =
          Dio()
            ..interceptors.add(
              InterceptorsWrapper(
                onRequest:
                    (options, handler) => handler.resolve(
                      Response(
                        requestOptions: options,
                        statusCode: 200,
                        data:
                            _session('new', [
                              'AMC_FIELD_STAFF',
                              'INSTALLATION_REPORT_PART_A_EDITOR',
                            ]).asJson(),
                      ),
                    ),
              ),
            );
      final notified = Completer<List<String?>>();
      AuthRepository.onTokensRefreshed = () async {
        final stored = await SecureStore().getAccessInfo();
        notified.complete(
          stored!.userRequest!.roles.map((r) => r.code).toList(),
        );
      };

      final token =
          await AuthRepository(refreshClient: refreshDio).refreshToken();

      expect(token, 'new');
      expect(await notified.future, [
        'AMC_FIELD_STAFF',
        'INSTALLATION_REPORT_PART_A_EDITOR',
      ]);
      refreshDio.close();
    },
  );

  test('a failing listener does not fail the refresh', () async {
    await SecureStore().setAccessInfo(_session('old', ['AMC_FIELD_STAFF']));
    final refreshDio =
        Dio()
          ..interceptors.add(
            InterceptorsWrapper(
              onRequest:
                  (options, handler) => handler.resolve(
                    Response(
                      requestOptions: options,
                      statusCode: 200,
                      data: _session('new', ['AMC_FIELD_STAFF']).asJson(),
                    ),
                  ),
            ),
          );
    AuthRepository.onTokensRefreshed = () async => throw StateError('boom');

    expect(
      await AuthRepository(refreshClient: refreshDio).refreshToken(),
      'new',
    );
    refreshDio.close();
  });

  test('userUpdated swaps the user without a loading state', () async {
    final session = _session('t1', ['AMC_FIELD_STAFF']);
    await SecureStore().setAccessInfo(session);
    final bloc = AuthBloc()..add(const AuthEvent.attemptLoad());
    await bloc.stream.firstWhere(
      (s) =>
          s.maybeWhen(authenticated: (_, __, ___) => true, orElse: () => false),
    );

    final states = <AuthState>[];
    final sub = bloc.stream.listen(states.add);
    final updated = _user([
      'AMC_FIELD_STAFF',
      'INSTALLATION_REPORT_PART_A_EDITOR',
    ]);
    bloc.add(AuthEvent.userUpdated(updated));
    await pumpEventQueue();

    expect(states, [
      AuthState.authenticated(
        accesstoken: 't1',
        refreshtoken: 'refresh-t1',
        userRequest: updated,
      ),
    ]);
    await sub.cancel();
    await bloc.close();
  });

  test('userUpdated is ignored when logged out', () async {
    final bloc = AuthBloc();
    final states = <AuthState>[];
    final sub = bloc.stream.listen(states.add);
    bloc.add(AuthEvent.userUpdated(_user(['AMC_FIELD_STAFF'])));
    await pumpEventQueue();

    expect(states, isEmpty);
    await sub.cancel();
    await bloc.close();
  });
}

extension on ResponseModel {
  /// Wire-format JSON: the generated `toJson` keeps nested freezed objects.
  Map<String, dynamic> asJson() =>
      jsonDecode(jsonEncode(toJson())) as Map<String, dynamic>;
}
