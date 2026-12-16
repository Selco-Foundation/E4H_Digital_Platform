import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:selco/features/amc/amc_rejection.dart';
import 'package:selco/model/scheduled_visit/scheduled_visit.dart';
import 'package:selco/model/workflow/workflow.dart';

ScheduledVisit _visit(Object? comment) => ScheduledVisit(
  id: 'v1',
  status: 'REJECTED',
  processInstances: [Workflow(rawJson: jsonEncode({'action': 'REJECT', 'comment': comment}))],
);

void main() {
  test('reasons are read from a JSON string comment, as the old page did', () {
    final reasons = amcRejectionReasons(
      _visit(jsonEncode([
        {'reason': 'Selfie missing', 'comment': 'Add a selfie at the site'},
        {'reason': ' Wrong reading ', 'comment': ''},
        {'reason': '', 'comment': 'ignored'},
      ])),
    );
    expect(reasons.map((r) => r.reason), ['Selfie missing', 'Wrong reading']);
    expect(reasons.map((r) => r.comment), ['Add a selfie at the site', null]);
  });

  test('a list comment works too; bad or missing comments give no reasons', () {
    expect(amcRejectionReasons(_visit([{'reason': 'Blurry photo'}])).single.reason, 'Blurry photo');
    expect(amcRejectionReasons(_visit('not json')), isEmpty);
    expect(amcRejectionReasons(_visit(null)), isEmpty);
    expect(amcRejectionReasons(const ScheduledVisit(status: 'REJECTED')), isEmpty);
  });

  test('only REJECTED visits are rework', () {
    expect(isAmcRejected(const ScheduledVisit(status: 'REJECTED')), isTrue);
    expect(isAmcRejected(const ScheduledVisit(status: 'PENDING_APPROVAL')), isFalse);
  });
}
