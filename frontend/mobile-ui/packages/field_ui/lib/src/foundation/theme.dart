import 'package:flutter/material.dart';

import 'colors.dart';
import 'typography.dart';

/// App-specific bits the package must not hard-code (logos, names, phone
/// numbers). Each app passes its own through [FieldBrandScope].
@immutable
class FieldBrand {
  const FieldBrand({
    required this.appName,
    required this.logoOnDark,
    required this.logoMarkOnDark,
    required this.logoStacked,
    this.poweredBy,
    this.splashLogo,
    this.loginLogo,
    this.loginHero,
  });

  final String appName;

  /// Horizontal logo for the blue header (32px high).
  final Widget logoOnDark;

  /// Mark only, for the side menu (64px high).
  final Widget logoMarkOnDark;

  /// Stacked logo for splash and login.
  final Widget logoStacked;

  /// e.g. "SELCO" under the splash.
  final String? poweredBy;

  /// Full-colour logo on the white splash; falls back to [logoStacked].
  final Widget? splashLogo;

  /// White mark over the login photo (40px high); falls back to
  /// [logoMarkOnDark].
  final Widget? loginLogo;

  /// Photo at the top of the login screen (with its own bottom wave).
  final Widget? loginHero;
}

class FieldBrandScope extends InheritedWidget {
  const FieldBrandScope({super.key, required this.brand, required super.child});

  final FieldBrand brand;

  static FieldBrand of(BuildContext context) {
    final scope = context.dependOnInheritedWidgetOfExactType<FieldBrandScope>();
    assert(scope != null, 'FieldBrandScope missing above this widget');
    return scope!.brand;
  }

  /// Null when no scope is above (tests, previews).
  static FieldBrand? maybeOf(BuildContext context) =>
      context.dependOnInheritedWidgetOfExactType<FieldBrandScope>()?.brand;

  @override
  bool updateShouldNotify(FieldBrandScope oldWidget) =>
      oldWidget.brand != brand;
}

/// Material theme matching the design tokens, so stock widgets that slip
/// through (dialogs, scroll bars, text selection) look right.
ThemeData buildFieldTheme() {
  final base = ThemeData(useMaterial3: true);
  return base.copyWith(
    scaffoldBackgroundColor: FieldColors.bgPage,
    colorScheme: base.colorScheme.copyWith(
      primary: FieldColors.actionPrimary,
      onPrimary: FieldColors.textOnPrimary,
      secondary: FieldColors.primary600,
      surface: FieldColors.surface,
      onSurface: FieldColors.textPrimary,
      error: FieldColors.error,
    ),
    textTheme: base.textTheme.copyWith(
      titleLarge: FieldText.h7,
      titleMedium: FieldText.body8,
      bodyLarge: FieldText.body6,
      bodyMedium: FieldText.body9,
      labelLarge: FieldText.body11,
      bodySmall: FieldText.caption,
    ),
    textSelectionTheme: const TextSelectionThemeData(
      cursorColor: FieldColors.actionPrimary,
      selectionHandleColor: FieldColors.actionPrimary,
    ),
    splashFactory: NoSplash.splashFactory,
    highlightColor: Colors.transparent,
    dividerColor: FieldColors.borderDefault,
  );
}
