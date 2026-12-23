import 'package:flutter/widgets.dart';

import '../../utils/utils.dart';
import '../i18n/report_text.dart';
import '../i18n/ui_text.dart';

/// "1 battery" / "3 batteries" for a unit type (BATTERY, INVERTER, PANEL).
String unitCountText(BuildContext context, String code, int n) {
  final (one, many) = switch (code.toUpperCase()) {
    'BATTERY' => (ReportText.batteryCountOne, ReportText.batteryCount),
    'INVERTER' => (ReportText.inverterCountOne, ReportText.inverterCount),
    _ => (ReportText.panelCountOne, ReportText.panelCount),
  };
  return n == 1 ? context.ui(one) : context.uiArgs(many, {'n': n});
}

/// A warranty duration ("5", "P5Y") as "5 years"; blank stays blank.
String warrantyYearsText(BuildContext context, String? raw) {
  if ((raw ?? '').trim().isEmpty) return '';
  final n = parseWarrantyYears(raw!.trim());
  if (n <= 0) return raw;
  return n == 1 ? context.ui(ReportText.yearOne) : context.uiArgs(ReportText.years, {'n': n});
}
