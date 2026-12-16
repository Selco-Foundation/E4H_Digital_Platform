import 'package:digit_forms_engine/models/schema_object/schema_object.dart';

import '../../model/assessment/assessment_form.dart';
import '../../model/assessment/assessment_form_type.dart';
import '../../model/assessment/assessment_mode.dart';
import '../../model/assessment/assessment_queue.dart';
import '../../model/response/responsemodel.dart';
import '../../repositories/assessment_draft_repo.dart';
import '../../repositories/assessment_form_repo.dart';
import '../../utils/assessment_form_mapper.dart';
import '../../utils/envConfig.dart';
import '../../utils/error_localization.dart';
import '../../utils/form_time_value.dart';
import '../../utils/i18_key_constants.dart' as i18;
import '../../utils/utils.dart';
import '../report/form_schema.dart';
import '../report/form_store.dart';
import 'assessment_page.dart';

/// The assessment form (S2) for the shared form screen: loads the mobile
/// schema and defaults as the old assessment form page did, and "Submit"
/// sends the same request. A send that fails for a reason worth retrying is
/// kept as a draft and the form turns read-only (old "frozen draft"); a
/// draft opened from Drafts is read-only from the start and sends as saved.
class AssessmentFormBackend extends FormBackend {
  AssessmentFormBackend({
    required this.drafts,
    required this.facility,
    required this.mode,
    required this.user,
    this.draftRequest,
    this.draftFacilityDefaults,
    AssessmentFormRepository? repository,
    String? tenantId,
  }) : _repo = repository ?? AssessmentFormRepository(),
       _tenantId = tenantId,
       _frozen = draftRequest != null,
       _pending = draftRequest;

  final AssessmentDraftRepository drafts;
  final AssessmentQueueFacility facility;
  final AssessmentMode mode;
  final UserRequest? user;
  final AssessmentSubmissionRequest? draftRequest;
  final Map<String, dynamic>? draftFacilityDefaults;
  final AssessmentFormRepository _repo;
  final String? _tenantId;

  bool _frozen;
  AssessmentSubmissionRequest? _pending;
  String? _formType;
  AssessmentFacilityDetails? _details;
  final Set<String> _editable = {};

  String get _assessorId => user?.uuid ?? user?.userName ?? '';

  @override
  bool get readOnly => _frozen;

  @override
  bool get showReadOnlyFields => true;

  @override
  bool get checkRules => true;

  @override
  String? get saveLabel => i18.dynamicForm.submit;

  @override
  Future<LoadedForm?> load() async {
    final draft = draftRequest;
    final planFacilityId = (draft?.planFacilityId ?? facility.planFacilityId)?.trim() ?? '';
    final category = (draft?.facilityCategory ?? facility.facilityCategory)?.trim() ?? '';
    if (planFacilityId.isEmpty || category.isEmpty) return null;
    final Map<String, dynamic> schema;
    if (draft != null) {
      final draftMode = draft.assessmentPhase == AssessmentPhase.PHONE ? AssessmentMode.remote : AssessmentMode.onSite;
      _formType = await _repo.selectFormCode(
        facilityCategory: category,
        mode: draftMode,
        questionnaire: draftFacilityDefaults?[AssessmentDraftRepository.formTypeKey] as String?,
      );
      schema = await _repo.loadCachedMobileSchema(_formType!);
    } else {
      final details = _facilityDetails(facility.facilityId);
      _formType = await _repo.selectFormCode(
        facilityCategory: category,
        mode: mode,
        questionnaire: mode == AssessmentMode.remote ? facility.onRemoteQuestionnaire : facility.onSiteQuestionnaire,
      );
      _details = await details;
      schema = await _repo.loadMobileSchema(_formType!);
    }
    _editable.clear();
    for (final page in (schema['pages'] as Map).values) {
      for (final e in (page['properties'] as Map).entries) {
        if (e.value['readOnly'] != true && e.value['displayOnly'] != true) _editable.add(e.key.toString());
      }
    }
    final def = FormSchemaDef.fromTransformed(schema, showReadOnly: true);
    final values = <String, dynamic>{
      for (final f in def.fields)
        if (f.defaultValue != null) f.key: f.defaultValue,
      ..._defaults(),
    };
    // Drafts keep multi-select answers as lists; the form keeps "A.B".
    for (final f in def.fields) {
      final v = values[f.key];
      if (f.kind == FormFieldKind.multiSelect && v is List) values[f.key] = formChoices(v).join('.');
    }
    return LoadedForm(rawSchema: schema, schema: def, values: values);
  }

  Future<AssessmentFacilityDetails?> _facilityDetails(String? id) async {
    final normalized = id?.trim() ?? '';
    if (normalized.isEmpty) return null;
    try {
      return await _repo.getFacilityDetails(facilityId: normalized);
    } catch (_) {
      return null;
    }
  }

  /// The old page's defaults: assessor, call date, facility details, and a
  /// draft's saved answers.
  Map<String, dynamic> _defaults() {
    String display(String? v) => (v?.trim() ?? '').isEmpty ? '---' : v!.trim();
    final draft = draftRequest;
    return {
      'assessorName': display(user?.name ?? user?.userName),
      'assessorContact': user?.mobileNumber?.trim() ?? '',
      'callDate': DateTime.now(),
      ...buildAssessmentFacilityDefaults(facility: _details, editableFieldNames: _editable, fallbackFacility: facility),
      if (draft != null)
        ...buildAssessmentDraftDefaults(request: draft, facility: facility, facilityDefaults: draftFacilityDefaults),
    };
  }

  /// The form's answers in the old engine's schema, for the old mapper.
  SchemaObject _schemaWith(LoadedForm form, Map<String, dynamic> values) {
    final raw = adaptTimeSchema(Map<String, dynamic>.from(jsonSafe(form.rawSchema) as Map));
    final pages = raw['pages'] as Map;
    for (final page in pages.values) {
      final props = (page as Map)['properties'] as Map;
      for (final e in props.entries) {
        final key = e.key.toString();
        if (!values.containsKey(key)) continue;
        final v = values[key];
        (e.value as Map)['value'] = v is DateTime ? v.toIso8601String() : v;
      }
    }
    return SchemaObject.fromJson(raw);
  }

  @override
  Future<void> save(LoadedForm form, Map<String, dynamic> values) async {
    final formType = _formType;
    if (formType == null) throw FormSaveError(i18.assessmentForm.unavailable);
    final request =
        _pending ??
        AssessmentSubmissionRequest(
          planFacilityId: facility.planFacilityId!,
          tenantId: _tenantId ?? envConfig.variables.tenantId,
          facilityCategory: facility.facilityCategory!.trim().toUpperCase(),
          assessmentPhase: assessmentPhaseOf(mode),
          submissionData: Map<String, dynamic>.from(
            jsonSafe(buildAssessmentSubmissionData(_schemaWith(form, values))) as Map,
          ),
          submittedByName: (user?.name ?? user?.userName ?? '').trim(),
          clientSubmissionTime: DateTime.now().millisecondsSinceEpoch,
        );
    try {
      await _repo.submitAssessment(request, formType: formType);
      await drafts.delete(request.tenantId, request.planFacilityId, request.assessmentPhase);
    } on AssessmentApiException catch (e) {
      final invalid = e.code == 'ASSESSMENT_INVALID_FORM_DATA';
      final field = e.fields.isEmpty ? null : e.fields.first;
      if (_frozen) {
        await _keepDraft(request, e.message, blocked: e.isAuthorizationFailure || e.isConflict);
        throw FormSaveError(e.message, field: invalid ? field : null);
      }
      if (invalid) throw FormSaveError(e.message, field: field);
      if (e.isRetryable || e.isAuthorizationFailure || e.isConflict) {
        await _keepDraft(request, e.message, blocked: e.isAuthorizationFailure || e.isConflict);
        _pending = request;
        _frozen = true;
        throw FormSaveError(e.isConflict ? i18.assessmentForm.conflictSaved : i18.assessmentForm.savedToDrafts);
      }
      throw FormSaveError(e.message);
    } catch (e) {
      if (e is FormSaveError) rethrow;
      if (_frozen) await _keepDraft(request, errorMessageKey(e));
      throw FormSaveError(errorMessageKey(e));
    }
  }

  Future<void> _keepDraft(AssessmentSubmissionRequest request, String error, {bool blocked = false}) => drafts.save(
    request: request,
    facility: facility,
    assessorId: _assessorId,
    blocked: blocked,
    error: error,
    facilityDefaults: {
      ...?draftFacilityDefaults,
      if (draftFacilityDefaults == null)
        ...buildAssessmentFacilityDefaults(facility: _details, editableFieldNames: _editable, fallbackFacility: facility),
      if (_formType != null) AssessmentDraftRepository.formTypeKey: _formType,
    },
  );
}
