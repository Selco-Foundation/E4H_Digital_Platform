import 'package:field_ui/field_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:selco/features/assessment/assessment_page.dart';
import 'package:selco/features/i18n/assessment_text.dart';
import 'package:selco/model/assessment/assessment_form_type.dart';
import 'package:selco/model/assessment/assessment_mode.dart';
import 'package:selco/model/assessment/assessment_queue.dart';

void main() {
  test('remote cards show the phone status, on-site cards the field status', () {
    const f = AssessmentQueueFacility(phoneStatus: 'PENDING_NO_ANSWER', fieldStatus: 'QUALIFIED');
    expect(assessmentStatusOf(f, AssessmentMode.remote).$1, AssessmentText.statusNoAnswer);
    expect(assessmentStatusOf(f, AssessmentMode.remote).$3, FieldChipTone.warning);
    expect(assessmentStatusOf(f, AssessmentMode.onSite).$1, AssessmentText.statusQualified);
  });

  test('no status is New; an unknown code is shown as it came', () {
    expect(assessmentStatusOf(const AssessmentQueueFacility(), AssessmentMode.remote).$1, AssessmentText.statusNew);
    final unknown = assessmentStatusOf(const AssessmentQueueFacility(fieldStatus: 'ON_HOLD'), AssessmentMode.onSite);
    expect(unknown.$1, isNull);
    expect(unknown.$2, 'ON_HOLD');
  });

  test('each tab uses the phase the old lists used', () {
    expect(assessmentPhaseOf(AssessmentMode.remote), AssessmentPhase.PHONE);
    expect(assessmentPhaseOf(AssessmentMode.onSite), AssessmentPhase.FIELD);
  });
}
