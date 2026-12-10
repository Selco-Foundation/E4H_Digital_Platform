/// Build-time settings, passed with `--dart-define-from-file=env/<name>.json`.
///
/// Keys are listed in `env/example.json`. Every value is a compile-time
/// constant, so nothing here can change while the app runs.
abstract final class Env {
  static const String name = String.fromEnvironment('ENV_NAME');
  static const String baseUrl = String.fromEnvironment('BASE_URL');
  static const String tenantId = String.fromEnvironment('TENANT_ID');
  static const String mdmsApiPath = String.fromEnvironment('MDMS_API_PATH');
  static const String actionsApiPath = String.fromEnvironment(
    'ACTIONS_API_PATH',
  );
  static const String checkBandwidthApi = String.fromEnvironment(
    'CHECK_BANDWIDTH_API',
  );
  static const String mobileAppGlobal = String.fromEnvironment(
    'MOBILE_APP_GLOBAL',
  );
  static const String privacyPolicyUrl = String.fromEnvironment(
    'PRIVACY_POLICY_URL',
  );
  static const String termsAndConditionsUrl = String.fromEnvironment(
    'TERMS_AND_CONDITIONS_URL',
  );

  /// Network timeouts in milliseconds.
  static const int connectTimeoutMs = int.fromEnvironment(
    'CONNECT_TIMEOUT',
    defaultValue: 60000,
  );
  static const int receiveTimeoutMs = int.fromEnvironment(
    'RECEIVE_TIMEOUT',
    defaultValue: 60000,
  );
  static const int sendTimeoutMs = int.fromEnvironment(
    'SEND_TIMEOUT',
    defaultValue: 60000,
  );

  static const int syncDownRetryCount = int.fromEnvironment(
    'SYNC_DOWN_RETRY_COUNT',
    defaultValue: 3,
  );

  /// Seconds between sync retries.
  static const int retryTimeIntervalSec = int.fromEnvironment(
    'RETRY_TIME_INTERVAL',
    defaultValue: 30,
  );

  /// When true, calls the backend does not support yet return dummy data
  /// (each marked `DUMMY-BACKEND`, listed in `DUMMY_BACKEND.md`). Off unless
  /// the env file turns it on, so a missing key never ships dummies.
  static const bool dummyBackend = bool.fromEnvironment('DUMMY_BACKEND');

  /// Keys the app cannot start without.
  static List<String> get missingRequired => [
    if (name.isEmpty) 'ENV_NAME',
    if (baseUrl.isEmpty) 'BASE_URL',
    if (tenantId.isEmpty) 'TENANT_ID',
  ];
}

/// Short name used at call sites: `if (kDummyBackend) ...`.
const bool kDummyBackend = Env.dummyBackend;
