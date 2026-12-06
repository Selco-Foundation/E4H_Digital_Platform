import 'dart:async';

import 'package:dio/dio.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:freezed_annotation/freezed_annotation.dart';

import '../../data/network_manager.dart';
import '../../data/api_interceptors.dart';
import '../../data/secure_storage/secureStore.dart';
import '../../model/dataModel.dart';
import '../../model/login/loginModel.dart';
import '../../model/response/responsemodel.dart';
import '../../repositories/app_init_repo.dart';
import '../../repositories/auth_repo.dart';
import '../../utils/app_logger.dart';
import '../../utils/i18_key_constants.dart' as i18;
import '../../utils/error_localization.dart';

part 'authbloc.freezed.dart';

class AuthBloc extends Bloc<AuthEvent, AuthState> {
  late String _accesstoken;
  late UserRequest _userRequest;
  late String _refreshtoken;
  final authRepository = AuthRepository();

  AuthBloc() : super(const AuthState.unauthenticated()) {
    on<_AuthLoginEvent>(_onLogin);
    on<_AuthLogoutEvent>(_onLogout);
    on<AuthLoadEvent>(_onLoad);
    on<_AuthUserUpdatedEvent>(_onUserUpdated);
  }

  Future<void> _storeRoleActions(UserRequest user) async {
    const actionMaster = 'actions-test';
    final actionsWrapper = await authRepository.searchRoleActions({
      "roleCodes": user.roles.map((e) => e.code).toList(),
      "tenantId": envConfig.variables.tenantId,
      "actionMaster": actionMaster,
      "enabled": true,
    });

    await SecureStore().setRoleActions(actionsWrapper);
  }

  /// The backend changed the user's roles and a token refresh brought the new
  /// user. Emits straight to `authenticated` (no `loading` in between) so
  /// screens, the navigation stack and form blocs stay as they are.
  Future<void> _onUserUpdated(
      _AuthUserUpdatedEvent event, Emitter<AuthState> emit) async {
    final current = state.mapOrNull(authenticated: (s) => s);
    if (current == null) return;

    final accessInfo = await SecureStore().getAccessInfo();
    // A logout or new login may have happened while storage was being read.
    if (state != current) return;

    _userRequest = event.userRequest;
    _accesstoken = accessInfo?.access_token ?? current.accesstoken;
    _refreshtoken = accessInfo?.refresh_token ?? current.refreshtoken ?? '';
    emit(AuthState.authenticated(
        accesstoken: _accesstoken,
        refreshtoken: _refreshtoken,
        userRequest: _userRequest));

    try {
      await _storeRoleActions(_userRequest);
    } catch (e) {
      AppLogger.instance.info(e, title: 'Action Wrapper error');
    }
  }

  FutureOr<void> _onLogin(
      _AuthLoginEvent event, Emitter<AuthState> emit) async {
    ResponseModel response;
    final secureStore = SecureStore();
    emit(const AuthState.loading());
    try {
      response = await authRepository.validateLogin(LoginModel(
        username: event.username,
        password: event.password,
        tenantId: envConfig.variables.tenantId,
        grant_type: 'password',
        userType: 'EMPLOYEE',
        scope: 'read',
      ));

      _accesstoken = response.access_token;
      _refreshtoken = response.refresh_token ?? '';
      if (response.userRequest == null) {
        emit(const AuthState.error(ErrorKeys.loginResponse));
        return;
      }
      _userRequest = response.userRequest!;

      AuthTokenInterceptor.resetLogoutGuard();
      await Future.wait([
        secureStore.setAccessToken(_accesstoken),
        secureStore.setAccessInfo(ResponseModel(
            access_token: _accesstoken,
            token_type: response.token_type,
            refresh_token: _refreshtoken,
            scope: response.scope,
            userRequest: _userRequest)),
      ]);

      await authRepository.reportLogin(_userRequest);

      emit(AuthState.authenticated(
          accesstoken: _accesstoken,
          refreshtoken: _refreshtoken,
          userRequest: _userRequest));
      try {
        await _storeRoleActions(_userRequest);

        secureStore.setSelectedIndividual(_userRequest.userName);
      } catch (e) {
        AppLogger.instance.info(e, title: 'Action Wrapper error');
      }
    } catch (err) {
      emit(AuthState.error(_messageKeyFromError(err)));
    }
  }

  String _messageKeyFromError(Object err) {
    if (err is AppNetworkException) {
      return _keyFromCode(err.code);
    }

    if (err is DioException) {
      final data = err.response?.data;
      if (data is Map<String, dynamic>) {
        final apiErr = (data['error'] ?? '').toString().toLowerCase();
        final desc = (data['error_description'] ?? '').toString().toLowerCase();
        if (apiErr.contains('invalid_grant') ||
            desc.contains('bad credentials')) {
          return i18.login.errorInvalidCredentials;
        }
      }
    }

    return i18.login.errorUnknown;
  }

  String _keyFromCode(LoginErrorCode code) {
    switch (code) {
      case LoginErrorCode.noNetwork:
        return i18.login.errorNoNetwork;
      case LoginErrorCode.noInternet:
        return i18.login.errorNoInternet;
      case LoginErrorCode.connectionFailed:
        return i18.login.errorConnectionFailed;
      case LoginErrorCode.requestTimeout:
        return i18.login.errorRequestTimeout;
      case LoginErrorCode.serverError:
        return i18.login.errorServer;
      case LoginErrorCode.invalidCredentials:
        return i18.login.errorInvalidCredentials;
      case LoginErrorCode.unknown:
        return i18.login.errorUnknown;
    }
  }

  FutureOr<void> _onLogout(
      _AuthLogoutEvent event, Emitter<AuthState> emit) async {
    // Emit first: the server logout call can be slow on field networks, and
    // LoginPage auto-navigates home while the state is still authenticated.
    emit(const AuthState.unauthenticated());
    await authRepository.logout();
  }

  Future<void> _onLoad(AuthLoadEvent event, Emitter<AuthState> emit) async {
    final secureStore = SecureStore();

    ResponseModel? accessInfo;
    accessInfo = await secureStore.getAccessInfo();

    if (accessInfo != null) {
      if (accessInfo.refresh_token == null || accessInfo.userRequest == null) {
        emit(const AuthState.unauthenticated());
        return;
      }
      AuthTokenInterceptor.resetLogoutGuard();
      _accesstoken = accessInfo.access_token;
      _refreshtoken = accessInfo.refresh_token!;
      _userRequest = accessInfo.userRequest!;

      emit(AuthState.authenticated(
          accesstoken: _accesstoken,
          refreshtoken: _refreshtoken,
          userRequest: _userRequest));
    } else {
      emit(const AuthState.unauthenticated());
    }
  }
}

@freezed
class AuthEvent with _$AuthEvent {
  const factory AuthEvent.login(
          {String? username,
          String? password,
          Map<DataModelType, Map<ApiOperation, String>>? actionMap}) =
      _AuthLoginEvent;
  const factory AuthEvent.logout() = _AuthLogoutEvent;
  const factory AuthEvent.attemptLoad() = AuthLoadEvent;
  const factory AuthEvent.userUpdated(UserRequest userRequest) =
      _AuthUserUpdatedEvent;
}

@freezed
class AuthState with _$AuthState {
  const factory AuthState.error(String message) = _ErrorState;
  const factory AuthState.unauthenticated() = _UnauthenticatedState;
  const factory AuthState.authenticated({
    required String accesstoken,
    required String? refreshtoken,
    required UserRequest? userRequest,
  }) = _AuthenticatedState;
  const factory AuthState.loading() = _LoadingState;
}
