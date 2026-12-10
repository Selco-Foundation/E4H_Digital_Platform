import 'package:flutter/painting.dart';

import 'colors.dart';

const _pkg = 'field_ui';
const _fallback = [
  'packages/field_ui/NotoSansKannada',
  // Add 'packages/field_ui/NotoSansTelugu' and 'packages/field_ui/NotoSansTamil'
  // here when their fonts are enabled in pubspec.yaml.
];

TextStyle _t(double size, double lineHeight, FontWeight weight) => TextStyle(
      fontFamily: 'Poppins',
      package: _pkg,
      fontFamilyFallback: _fallback,
      fontSize: size,
      height: lineHeight / size,
      fontWeight: weight,
      color: FieldColors.textPrimary,
      leadingDistribution: TextLeadingDistribution.even,
    );

/// Type scale. The app runs on body8 (section and card titles),
/// body9/body10 (values and labels), body11 (small buttons) and caption.
abstract final class FieldText {
  static final h6 = _t(24, 36, FontWeight.w600);
  static final h7 = _t(20, 30, FontWeight.w600); // page title
  static final body3 = _t(20, 30, FontWeight.w400);
  static final body4 = _t(20, 30, FontWeight.w600); // screen titles
  static final body5 = _t(18, 27, FontWeight.w600); // large button
  static final body6 = _t(16, 24, FontWeight.w400);
  static final body7 = _t(16, 24, FontWeight.w500);
  static final body8 = _t(16, 24, FontWeight.w600); // section/card titles
  static final body9 = _t(14, 21, FontWeight.w400); // values, paragraphs
  static final body10 = _t(14, 21, FontWeight.w500); // labels, rows, tabs
  static final body11 = _t(14, 21, FontWeight.w600); // button labels
  static final caption = _t(12, 18, FontWeight.w400);
  static final captionMedium = _t(12, 18, FontWeight.w500);
  static final captionSemibold = _t(12, 18, FontWeight.w600);
}
