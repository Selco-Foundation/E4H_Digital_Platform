import 'package:field_ui/field_ui.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_svg/flutter_svg.dart';

const _logos = 'assets/images/brand';

/// This app's logos and names for the field_ui screens.
final appBrand = FieldBrand(
  appName: 'Saura-eMitra',
  logoOnDark: SvgPicture.asset('$_logos/logo-horizontal-on-dark.svg', height: 24),
  logoMarkOnDark: SvgPicture.asset('$_logos/logo-mark-on-dark.svg', height: 48),
  logoStacked: SvgPicture.asset('$_logos/logo-stacked.svg', height: 120),
  poweredBy: 'SELCO',
  splashLogo: SvgPicture.asset('$_logos/logo-full.svg', width: 220),
  loginLogo: SvgPicture.asset('$_logos/logo-mark-white.svg', height: 32),
  loginHero: Image.asset('$_logos/login-hero.webp', fit: BoxFit.cover, alignment: Alignment.topCenter),
  // Final prototype splash: three layers on one 183 × 36 canvas shown 56 high
  // (284.67 × 56); the panels and "+" take the first 52.7 units.
  splashParts: FieldSplashParts(
    panels: SvgPicture.asset('$_logos/splash-panels.svg', fit: BoxFit.fill),
    plus: SvgPicture.asset('$_logos/splash-plus.svg', fit: BoxFit.fill),
    text: SvgPicture.asset('$_logos/splash-text.svg', fit: BoxFit.fill),
    width: 284.67,
    height: 56,
    markWidth: 52.7 * 56 / 36,
  ),
);
