import 'dart:async';
import 'dart:convert';

import 'package:dio/dio.dart';

import '../data/api_interceptors.dart';
import '../data/network_manager.dart';
import '../data/remote_client.dart';
import '../data/secure_storage/secureStore.dart';
import '../model/login/loginModel.dart';
import '../model/request/requestInfo.dart';
import '../model/response/otp_response.dart';
import '../model/response/responsemodel.dart';
import '../model/role_actions/role_actions_model.dart';
import '../utils/app_logger.dart';
import '../utils/envConfig.dart';
import '../utils/error_localization.dart';

class MissingRefreshCredentials implements Exception {
  const MissingRefreshCredentials();
}

class AuthRepository {
  final Dio? _refreshClient;
  AuthRepository({Dio? refreshClient}) : _refreshClient = refreshClient;

  /// Called after a token refresh has been saved. Set by the UI isolate only;
  /// the background service leaves it null.
  static Future<void> Function()? onTokensRefreshed;

  Future<ResponseModel> validateLogin(LoginModel body) async {
    final formData = body.toJson();

    final authClient = Dio(configuredApiOptions());
    authClient.interceptors.addAll([
      NetworkErrorNormalizerInterceptor(),
    ]);

    final headers = <String, String>{
      "content-type": 'application/x-www-form-urlencoded',
      "Access-Control-Allow-Origin": "*",
      "authorization": "Basic ZWdvdi11c2VyLWNsaWVudDo=",
    };

    try {
      final response = await authClient.post('user/oauth/token',
          data: formData, options: Options(headers: headers));
      final responseBody = ResponseModel.fromJson(response.data);
      authClient.close();

      return responseBody;
    } on DioException catch (err) {
      throw _normalizedLoginException(err);
    }
  }

  Future<void> reportLogin(UserRequest user) async {
    const path = 'im-services/user/login/_report';

    try {
      final client = DioClient().dio;
      await client.post(
        path,
        data: {
          'User': user.toJson(),
          'application': 'FIELD_ASSIST',
        },
        options: Options(
          extra: const {
            suppressSessionExpiryExtraKey: true,
          },
        ),
      );
    } catch (error, stackTrace) {
      AppLogger.instance.error(
        title: 'Login report error',
        message: error.toString(),
        stackTrace: stackTrace,
      );
    }
  }

  AppNetworkException _normalizedLoginException(DioException err) {
    final wrapped = err.error;
    if (wrapped is AppNetworkException) {
      return wrapped;
    }

    final status = err.response?.statusCode ?? 0;
    if (status == 401) {
      return const AppNetworkException(LoginErrorCode.invalidCredentials);
    }

    if (status >= 500) {
      return const AppNetworkException(LoginErrorCode.serverError);
    }

    return AppNetworkException(
      LoginErrorCode.unknown,
      rawMessage: err.message,
    );
  }

  Future<void> logout() async {
    AuthTokenInterceptor.invalidateSession();
    final generation = AuthTokenInterceptor.sessionGeneration;
    final secureStore = SecureStore();
    try {
      final accessToken = await secureStore.getAccessToken();
      if (accessToken != null && accessToken.trim().isNotEmpty) {
        await DioClient().dio.post(
          'user/_logout',
          queryParameters: {'tenantId': envConfig.variables.tenantId},
          data: {'access_token': accessToken},
          options: Options(extra: const {
            suppressSessionExpiryExtraKey: true,
            suppressBodyLoggingExtraKey: true,
          }),
        );
      }
    } catch (error) {
      AppLogger.instance.error(
        title: 'Logout request failed',
        message: error is DioException
            ? 'HTTP ${error.response?.statusCode}, ${error.type.name}'
            : error.runtimeType.toString(),
      );
    } finally {
    // A new login (which bumps the generation) may have completed while the
    // logout request was in flight; don't wipe its credentials.
    if (generation == AuthTokenInterceptor.sessionGeneration) {
      await secureStore.deleteAccessToken();
      await secureStore.deleteAccessInfo();
      await secureStore.deleteSelectedIndividual();
    }
    }
  }

  Future<String> refreshToken() async {
    final generation = AuthTokenInterceptor.sessionGeneration;
    final secureStore = SecureStore();
    final ResponseModel? accessInfo = await secureStore.getAccessInfo();

    AppLogger.instance.info("Refreshing authentication token");
    if (accessInfo == null ||
        accessInfo.refresh_token?.trim().isNotEmpty != true) {
      throw const MissingRefreshCredentials();
    }

    final dio = _refreshClient ?? Dio(configuredApiOptions());
    final form = {
      'grant_type': 'refresh_token',
      'refresh_token': accessInfo.refresh_token,
    };
    final headers = {
      "content-type": "application/x-www-form-urlencoded",
      "authorization": "Basic ZWdvdi11c2VyLWNsaWVudDo=",
    };

    final resp = await dio.post('user/oauth/token',
        data: form, options: Options(headers: headers));
    final body = ResponseModel.fromJson(resp.data);

    final currentInfo = await secureStore.getAccessInfo();
    if (generation != AuthTokenInterceptor.sessionGeneration ||
        currentInfo?.refresh_token != accessInfo.refresh_token) {
      throw StateError('Session changed during token refresh');
    }
    await Future.wait([
      secureStore.setAccessToken(body.access_token),
      secureStore.setAccessInfo(body),
    ]);

    // The refresh response carries the user's roles. The backend revokes the
    // access token when it changes a user's roles, so this is where the app
    // learns about the change. Not awaited: the interceptor replays the
    // original request right away.
    final onRefreshed = onTokensRefreshed;
    if (onRefreshed != null) {
      unawaited(onRefreshed().catchError((Object error) {
        AppLogger.instance.info(error, title: 'Role sync after refresh failed');
      }));
    }

    return body.access_token;
  }

  Future<SendOtpResponse> sendOtp(Map<String, dynamic> body) async {
    final dio = DioClient().dio;
    try {
      final response = await dio.post('user-otp/v1/_send', data: {"otp": body});
      final responseBody = SendOtpResponse.fromJson(response.data);

      return responseBody;
    } catch (err) {
      rethrow;
    }
  }

  Future<RequestInfoModel> resetPassword(Map<String, dynamic> body) async {
    final dio = DioClient().dio;
    try {
      final response =
          await dio.post('user/password/nologin/_update', data: body);
      final responseBody = RequestInfoModel.fromJson(response.data);

      return responseBody;
    } catch (err) {
      if (err is DioException) {
        throw Exception(dioErrorKey(err));
      }
      rethrow;
    }
  }

  Future<RoleActionsWrapperModel> searchRoleActions(
    Map<String, dynamic> body,
  ) async {
    String url = envConfig.variables.actionMapApiPath;
    final client = DioClient().dio;

    try {
      final Response response = await client.post(url, data: body);
      return RoleActionsWrapperModel.fromJson(json.decode(response.toString()));
    } catch (_) {
      rethrow;
    }
  }
}
