import 'dart:async';

import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_crashlytics/firebase_crashlytics.dart';
import 'package:flutter/foundation.dart';

/// Sends uncaught errors to Crashlytics when Firebase is configured.
///
/// Firebase is optional: without `google-services.json` (Android) or
/// `GoogleService-Info.plist` (iOS) [init] leaves reporting off and errors go
/// to the console only.
abstract final class CrashReporting {
  static bool _enabled = false;

  static bool get enabled => _enabled;

  static Future<void> init() async {
    try {
      await Firebase.initializeApp();
      _enabled = true;
    } catch (e) {
      debugPrint('Firebase not configured, crash reporting off: $e');
    }

    if (_enabled) {
      // Debug runs stay out of the crash dashboard.
      await FirebaseCrashlytics.instance.setCrashlyticsCollectionEnabled(
        !kDebugMode,
      );
    }

    FlutterError.onError = (details) {
      FlutterError.presentError(details);
      if (_enabled) {
        FirebaseCrashlytics.instance.recordFlutterFatalError(details);
      }
    };
    PlatformDispatcher.instance.onError = (error, stack) {
      record(error, stack, fatal: true);
      return true;
    };
  }

  /// Records a caught error. Use for failures the user does not see as a crash
  /// but that we need to know about (sync errors, bad server data).
  static void record(Object error, StackTrace? stack, {bool fatal = false}) {
    debugPrint('Error: $error\n$stack');
    if (_enabled) {
      unawaited(
        FirebaseCrashlytics.instance.recordError(error, stack, fatal: fatal),
      );
    }
  }
}
