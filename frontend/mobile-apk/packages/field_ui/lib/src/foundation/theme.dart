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
    this.splashParts,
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

  /// Layers of the animated splash logo; without them the splash fades in
  /// [splashLogo].
  final FieldSplashParts? splashParts;
}

/// The splash logo in three layers drawn on the same canvas of
/// [width] × [height] (logical px): solar panels, the "+" and the wordmark.
/// [markWidth] is the width of the panels and "+" (the part centred first).
class FieldSplashParts {
  const FieldSplashParts({
    required this.panels,
    required this.plus,
    required this.text,
    required this.width,
    required this.height,
    required this.markWidth,
    this.plusOrigin = const Alignment(-0.712, 0),
    this.textStart = 0.295,
  });

  final Widget panels;
  final Widget plus;
  final Widget text;
  final double width;
  final double height;
  final double markWidth;

  /// Where the "+" pops from.
  final Alignment plusOrigin;

  /// Fraction of [width] where the wordmark starts.
  final double textStart;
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
