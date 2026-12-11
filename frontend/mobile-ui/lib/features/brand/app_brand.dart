import 'package:field_ui/field_ui.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_svg/flutter_svg.dart';

const _logos = 'assets/images/brand';

/// This app's logos and names for the field_ui screens.
final appBrand = FieldBrand(
  appName: 'Saura-eMitra',
  logoOnDark: SvgPicture.asset(
    '$_logos/logo-horizontal-on-dark.svg',
    height: 32,
  ),
  logoMarkOnDark: SvgPicture.asset('$_logos/logo-mark-on-dark.svg', height: 64),
  logoStacked: SvgPicture.asset('$_logos/logo-stacked.svg', height: 120),
  poweredBy: 'SELCO',
  splashLogo: SvgPicture.asset('$_logos/logo-full.svg', width: 220),
  loginLogo: SvgPicture.asset('$_logos/logo-mark-white.svg', height: 40),
  loginHero: Image.asset(
    '$_logos/login-hero.webp',
    fit: BoxFit.cover,
    alignment: Alignment.topCenter,
  ),
);
