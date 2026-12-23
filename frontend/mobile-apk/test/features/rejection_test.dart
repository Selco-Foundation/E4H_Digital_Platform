import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:selco/data/nosql/workflow_audit_details.dart';
import 'package:selco/features/installations/installation_card_view.dart';
import 'package:selco/features/report/rejection.dart';
import 'package:selco/model/activity_facility/activity_facility.dart';
import 'package:selco/model/activity_facility_workflow/activity_facility_workflow.dart';
import 'package:selco/model/comment/comment.dart';
import 'package:selco/model/transaction/transaction.dart';
import 'package:selco/model/workflow/workflow.dart';
import 'package:shared_preferences/shared_preferences.dart';

Comment _c(String type, String reason, String comment, {String? label}) =>
    Comment(
      assetType: type,
      commentMessage: jsonEncode({
        'reason': reason,
        'comment': comment,
        if (label != null) 'sectionLabel': label,
      }),
    );

ActivityFacilityWorkflow _wf(
  String status,
  List<Transaction> tx, {
  String? overall,
  DateTime? at,
}) => ActivityFacilityWorkflow(
  activityFacility: ActivityFacility(id: 'af1'),
  status: status,
  transactions: tx,
  workflow: Workflow(
    comment: overall,
    auditDetails: WorkflowAuditDetails(lastModifiedTime: at),
  ),
);

void main() {
  test('rejected card text: overall comment, else the latest reasons', () {
    final tx = [
      Transaction(transactionId: 't1', comments: [_c('BATTERY', 'Serial mismatch', 'Battery 2 serial')]),
    ];
    expect(rejectionCardText(_wf('REJECTED_BY_QC_SPOC', tx, overall: 'Photos blurry')), 'Photos blurry');
    expect(rejectionCardText(_wf('REJECTED_BY_QC_SPOC', tx)), 'Serial mismatch');
    expect(rejectionCardText(_wf('SUBMITTED_BY_FIELD_STAFF', tx)), isNull);
  });

  test('comments map to the hub steps they flag', () {
    final wf = _wf(
      'REJECTED_BY_FIELD_SUPERVISOR',
      [
        Transaction(
          transactionId: 'old',
          comments: [_c('PANEL', 'Old', 'old note')],
        ),
        Transaction(
          transactionId: 't2',
          comments: [
            _c('BATTERY', 'Serial mismatch', 'Battery 2 serial does not match'),
            _c('INSTALLATION_IMAGE_ACDB', 'Blurry', 'Retake ACDB photos'),
            _c(
              'BOM_FORM',
              'Wrong quantity',
              'Saddle nails count',
              label: 'Bill of Material',
            ),
          ],
        ),
      ],
      overall: 'Please correct and resend',
      at: DateTime(2026, 12, 14),
    );
    final r = readRejection(wf)!;
    expect(r.tag, 't2');
    expect(r.reason, 'Please correct and resend');
    expect(r.date, DateTime(2026, 12, 14));
    expect(r.flagged, {FixStep.battery, FixStep.photos, FixStep.other});
    expect(
      r.of(FixStep.battery).single.text,
      'Serial mismatch – Battery 2 serial does not match',
    );
    expect(r.photo('acdb').single.text, 'Blurry – Retake ACDB photos');
    expect(r.of(FixStep.other).single.label, 'Bill of Material');
    expect(r.of(FixStep.panel), isEmpty);
  });

  test(
    'completion report comments flag the certificate / handover documents, not Installation Images',
    () {
      final wf = _wf('REJECTED_BY_FIELD_SUPERVISOR', [
        Transaction(
          transactionId: 't1',
          comments: [
            _c(
              'INSTALLATION_COMPLETION_REPORT',
              'Incorrect System Parameters',
              '',
              label: 'Installation Completion Report',
            ),
            _c(
              'INSTALLATION_IMAGE_REPORT',
              'Wrong file',
              '',
              label: 'Installation Completion Report',
            ),
          ],
        ),
      ]);
      final r = readRejection(wf)!;
      expect(r.flagged, {FixStep.report});
      expect(
        r.of(FixStep.report).first.label,
        'Installation Completion Report',
      );
    },
  );

  test('warranty card comments flag the Warranty Card document', () {
    final wf = _wf('REJECTED_BY_FIELD_SUPERVISOR', [
      Transaction(
        transactionId: 't1',
        comments: [
          _c('WARRANTY_CARD', 'Image Not Clear', '', label: 'Warranty Card'),
        ],
      ),
    ]);
    final r = readRejection(wf)!;
    expect(r.flagged, {FixStep.warranty});
  });

  test('no overall comment: the reasons are joined; not rejected: null', () {
    final wf = _wf('REJECTED_BY_QC_SPOC', [
      Transaction(
        comments: [
          _c('INVERTER', 'Wrong make', ''),
          _c('PANEL', 'Damaged', 'Cracked panel'),
        ],
      ),
    ]);
    expect(readRejection(wf)!.reason, 'Wrong make, Damaged');
    expect(readRejection(_wf('SUBMITTED_BY_FIELD_STAFF', const [])), isNull);
  });

  test(
    'who can fix: supervisor QC rejection yes, field staff QC rejection view-only',
    () {
      expect(
        canFixRejection('REJECTED_BY_FIELD_SUPERVISOR', 'FIELD_STAFF'),
        isTrue,
      );
      expect(canFixRejection('REJECTED_BY_QC_SPOC', 'FIELD_STAFF'), isFalse);
      expect(canFixRejection('REJECTED_BY_QC_SPOC', 'SUPERVISOR'), isTrue);
      expect(
        canFixRejection('ASSIGNED_TO_FIELD_STAFF', 'FIELD_STAFF'),
        isFalse,
      );
    },
  );

  test('fixed steps are kept per rejection and cleared on resubmit', () async {
    SharedPreferences.setMockInitialValues({});
    final t = FixTracker(await SharedPreferences.getInstance());
    await t.markFixed('af1', 't2', FixStep.battery);
    await t.markFixed('af1', 't2', FixStep.photos);
    expect(await t.fixed('af1', 't2'), {FixStep.battery, FixStep.photos});
    expect(await t.fixed('af1', 't3'), isEmpty);
    await t.clear('af1');
    expect(await t.fixed('af1', 't2'), isEmpty);
  });

  test('documents of the report section are tracked one by one', () async {
    SharedPreferences.setMockInitialValues({});
    final t = FixTracker(await SharedPreferences.getInstance());
    await t.markSaved('af1', 't2', FixTracker.docKey('handover'));
    await t.markFixed('af1', 't2', FixStep.warranty);
    expect(await t.saved('af1', 't2'), {'doc:handover', 'warranty'});
    expect(await t.fixed('af1', 't2'), {FixStep.warranty});
  });
}
