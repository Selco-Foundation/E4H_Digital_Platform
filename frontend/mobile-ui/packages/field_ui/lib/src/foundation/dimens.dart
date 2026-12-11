import 'package:flutter/painting.dart';

/// Spacing scale (px).
abstract final class FieldSpace {
  static const s1 = 4.0;
  static const s2 = 8.0;
  static const s3 = 12.0;
  static const s4 = 16.0;
  static const s5 = 20.0;
  static const s6 = 24.0; // screen side margin
  static const s8 = 32.0;
  static const s10 = 40.0;
  static const s20 = 80.0;
}

abstract final class FieldRadius {
  static const xs2 = 2.0;
  static const xs = 4.0; // inputs, tags, progress bars
  static const sm = 6.0; // small buttons (every mobile CTA)
  static const md = 8.0;
  static const lg = 10.0;
  static const xl = 12.0; // cards
  static const xl2 = 16.0; // chips, sheets
  static const xl3 = 20.0; // nav pills, sheet top corners
  static const xl4 = 24.0; // modals
  static const full = 9999.0;
}

abstract final class FieldSize {
  static const controlSm = 32.0;
  static const controlMd = 40.0;
  static const controlLg = 44.0;
  static const inputHeight = 36.0;
  static const iconSm = 16.0;
  static const iconMd = 20.0;
  static const iconLg = 24.0;
  static const touchTarget = 44.0;
  static const bottomNavHeight = 64.0;
}

abstract final class FieldShadows {
  static const defaultShadow = [
    BoxShadow(color: Color(0x33000000), offset: Offset(0, 1), blurRadius: 3),
  ];
  static const active = [
    BoxShadow(color: Color(0x33000000), offset: Offset(0, 3), blurRadius: 3),
  ];
  static const floating = [
    BoxShadow(color: Color(0x1A000000), offset: Offset(0, 4), blurRadius: 20),
  ];
  static const header = [
    BoxShadow(color: Color(0x17000000), offset: Offset(0, 4), blurRadius: 6),
  ];
  static const sheet = [
    BoxShadow(color: Color(0x24002E17), offset: Offset(0, -4), blurRadius: 20),
  ];
}
