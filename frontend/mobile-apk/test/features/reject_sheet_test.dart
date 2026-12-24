import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:selco/features/report/reject_sheet.dart';
import 'package:selco/features/report/rejection.dart';

void main() {
  test('Reject sends the old send-back transaction: one comment per reason, tagged with the unit type', () {
    final tx = rejectTransaction(
      activityFacilityId: 'af-1',
      unitCode: 'BATTERY',
      reasons: const [
        RejectReason('Wrong serial number', 'Unit 2 serial is blurred'),
        RejectReason('', '   '),
        RejectReason('', 'Retake the group photo'),
      ],
    );
    expect(tx['activityFacilityId'], 'af-1');
    final comments = (tx['comments'] as List).cast<Map<String, dynamic>>();
    expect(comments, hasLength(2));
    expect(comments.map((c) => c['assetType']), everyElement('Battery'));
    expect(jsonDecode(comments.first['commentMessage'] as String), {
      'reason': 'Wrong serial number',
      'comment': 'Unit 2 serial is blurred',
    });
    // The field staff's fix mode reads it back as the Batteries step.
    expect(ReportRejection.unitStep(comments.first['assetType'] as String), FixStep.battery);
  });
}
