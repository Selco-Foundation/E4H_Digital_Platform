import 'dart:io';

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:isar_community/isar.dart';
import 'package:selco/data/nosql/cache_assessment_draft.dart';
import 'package:selco/features/assessment/assessment_drafts.dart';
import 'package:selco/features/assessment/assessment_form_store.dart';
import 'package:selco/features/report/form_schema.dart';
import 'package:selco/features/report/form_store.dart';
import 'package:selco/model/assessment/assessment_form.dart';
import 'package:selco/model/assessment/assessment_form_type.dart';
import 'package:selco/model/assessment/assessment_mode.dart';
import 'package:selco/model/assessment/assessment_queue.dart';
import 'package:selco/repositories/assessment_draft_repo.dart';
import 'package:selco/repositories/assessment_form_repo.dart';

import '../support/offline_isar.dart';

/// A transformed assessment mobile schema, as the old page loaded it.
Map<String, dynamic> _schema() => {
  'name': 'Assessment.AWC_PHONE',
  'version': 1,
  'pages': {
    'details': {
      'page': 'details',
      'type': 'object',
      'label': 'Details',
      'order': 1,
      'properties': {
        'facilityName': {'fieldName': 'facilityName', 'type': 'string', 'format': 'text', 'readOnly': true, 'order': 1},
        'callDate': {'fieldName': 'callDate', 'type': 'string', 'format': 'date', 'order': 2},
        'power': {
          'fieldName': 'power',
          'type': 'string',
          'format': 'dropdown',
          'isMultiSelect': true,
          'order': 3,
          'enums': [
            {'code': 'GRID', 'name': 'Grid'},
            {'code': 'OTHER', 'name': 'Other'},
          ],
          'validations': [
            {'type': 'required', 'value': true},
          ],
        },
        'powerOther': {
          'fieldName': 'powerOther',
          'type': 'string',
          'format': 'custom',
          'schemaCode': 'ASSESSMENT_OTHER_FOR:power',
          'order': 4,
        },
        'phone': {
          'fieldName': 'phone',
          'type': 'string',
          'format': 'text',
          'order': 5,
          'validations': [
            {'type': 'pattern', 'value': r'^[6-9][0-9]{9}$', 'message': 'BAD_PHONE'},
            {'type': 'maxLength', 'value': 10},
          ],
        },
      },
    },
  },
};

class _Forms extends AssessmentFormRepository {
  _Forms() : super(dio: Dio(), tenantId: 'tenant');

  final sent = <AssessmentSubmissionRequest>[];
  Object? failWith;

  @override
  Future<String> selectFormCode({required String facilityCategory, required AssessmentMode mode, String? questionnaire}) async =>
      'AWC_PHONE';

  @override
  Future<Map<String, dynamic>> loadMobileSchema(String formType, {bool forceRefresh = false}) async => _schema();

  @override
  Future<Map<String, dynamic>> loadCachedMobileSchema(String formType) async => _schema();

  @override
  Future<AssessmentSubmissionResponse> submitAssessment(AssessmentSubmissionRequest request, {String? formType}) async {
    final f = failWith;
    if (f != null) {
      failWith = null;
      throw f;
    }
    sent.add(request);
    return const AssessmentSubmissionResponse();
  }
}

const _facility = AssessmentQueueFacility(planFacilityId: 'pf1', facilityName: 'AWC Kunigal', facilityCategory: 'anganwadi');

void main() {
  setUpAll(initializeOfflineIsar);
  late Directory dir;
  late Isar isar;

  setUp(() async {
    dir = await Directory.systemTemp.createTemp('assessment-form-');
    isar = await Isar.open([CacheAssessmentDraftSchema], directory: dir.path, name: 'assessment-form', inspector: false);
  });
  tearDown(() async {
    await isar.close();
    await dir.delete(recursive: true);
  });

  test('schema: multi-select, Other box, read-only shown, other rules', () {
    final s = FormSchemaDef.fromTransformed(_schema(), showReadOnly: true);
    final byKey = {for (final f in s.fields) f.key: f};
    expect(byKey['power']!.kind, FormFieldKind.multiSelect);
    expect(byKey['facilityName']!.visible, isTrue);
    expect(byKey['facilityName']!.readOnly, isTrue);
    expect(FormSchemaDef.fromTransformed(_schema()).fields.firstWhere((f) => f.key == 'facilityName').visible, isFalse);

    final other = byKey['powerOther']!;
    expect(formFieldShown(other, formVisibilityContext(s, {'power': 'GRID'})), isFalse);
    expect(formFieldShown(other, formVisibilityContext(s, {'power': 'GRID.OTHER'})), isTrue);

    final phone = byKey['phone']!;
    expect(formRuleError(phone, ''), isNull);
    expect(formRuleError(phone, '9876543210'), isNull);
    expect(formRuleError(phone, '12345'), 'BAD_PHONE');
    expect(formChoices(['A', ' B ']), ['A', 'B']);
    expect(formChoices('A.B'), ['A', 'B']);
  });

  test('submit sends what the old page sent and removes the draft', () async {
    final forms = _Forms();
    final drafts = AssessmentDraftRepository(isar);
    final backend = AssessmentFormBackend(
      drafts: drafts,
      facility: _facility,
      mode: AssessmentMode.remote,
      user: null,
      repository: forms,
      tenantId: 'tenant',
    );
    final form = (await backend.load())!;
    expect(form.values['facilityName'], 'AWC Kunigal');
    await backend.save(form, {
      ...form.values,
      'callDate': DateTime(2026, 12, 16),
      'power': 'GRID',
      'powerOther': 'ignored while hidden',
      'phone': '9876543210',
    });
    final data = forms.sent.single.submissionData;
    expect(data['power'], ['GRID']);
    expect(data['callDate'], '2026-12-16');
    expect(data.containsKey('facilityName'), isFalse);
    expect(data.containsKey('powerOther'), isFalse);
    expect(forms.sent.single.assessmentPhase, AssessmentPhase.PHONE);
    expect(forms.sent.single.facilityCategory, 'ANGANWADI');
  });

  test('a send worth retrying is kept as a draft and the form turns read-only', () async {
    final forms = _Forms()..failWith = const AssessmentApiException(statusCode: 503, code: 'DOWN', message: 'down');
    final drafts = AssessmentDraftRepository(isar);
    final backend = AssessmentFormBackend(
      drafts: drafts,
      facility: _facility,
      mode: AssessmentMode.remote,
      user: null,
      repository: forms,
      tenantId: 'tenant',
    );
    final form = (await backend.load())!;
    final values = {...form.values, 'power': 'GRID'};
    await expectLater(backend.save(form, values), throwsA(isA<FormSaveError>()));
    expect(backend.readOnly, isTrue);
    expect(await drafts.find(tenantId: 'tenant', assessorId: '', planFacilityId: 'pf1', phase: AssessmentPhase.PHONE),
        isNotNull);
    await backend.save(form, values);
    expect(forms.sent, hasLength(1));
    expect(await drafts.find(tenantId: 'tenant', assessorId: '', planFacilityId: 'pf1', phase: AssessmentPhase.PHONE),
        isNull);
  });

  test('sending drafts: sent ones go, a conflict is blocked', () async {
    final forms = _Forms();
    final drafts = AssessmentDraftRepository(isar);
    for (final id in ['a', 'b']) {
      await drafts.save(
        request: AssessmentSubmissionRequest(
          planFacilityId: id,
          tenantId: 'tenant',
          facilityCategory: 'ANGANWADI',
          assessmentPhase: AssessmentPhase.PHONE,
          submissionData: const {'remarks': 'x'},
          clientSubmissionTime: 1,
        ),
        facility: AssessmentQueueFacility(planFacilityId: id),
        assessorId: 'user',
        blocked: false,
        error: 'offline',
      );
    }
    final list = await loadAssessmentDrafts(drafts, assessorId: 'user', phases: {AssessmentPhase.PHONE});
    expect(await loadAssessmentDrafts(drafts, assessorId: 'user', phases: {AssessmentPhase.FIELD}), isEmpty);
    forms.failWith = const AssessmentApiException(statusCode: 409, code: 'CONFLICT', message: 'taken');
    expect(await sendAssessmentDrafts(drafts, forms, list), 1);
    final left = await loadAssessmentDrafts(drafts, assessorId: 'user', phases: {AssessmentPhase.PHONE});
    expect(left.single.status, AssessmentDraftStatus.blocked);
    expect(forms.sent, hasLength(1));
  });
}
