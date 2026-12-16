import 'package:isar_community/isar.dart';

import '../../data/secure_storage/secureStore.dart';
import '../../model/appconfig/mdmsRequest.dart';
import '../../model/scheduled_visit/scheduled_visit.dart';
import '../../repositories/app_init_repo.dart';
import '../../repositories/dynamic_form_repo.dart';
import '../../utils/app_logger.dart';
import '../../utils/utils.dart';
import '../report/form_schema.dart';
import '../report/form_store.dart';
import 'amc_data.dart';

/// The AMC visit form (`AssetForm.AMC_SCHEDULED_MAINTENANCE`) loaded and
/// saved with the same steps as the old AMC dynamic form page, so the old
/// submit, OTP and sync see the same data.
class AmcFormBackend extends FormBackend {
  AmcFormBackend(this.isar, this.visit, {AppInitRepo? repo, AmcDynamicFormRepository? forms})
    : _repo = repo ?? AppInitRepo(),
      _forms = forms ?? AmcDynamicFormRepository();

  final Isar isar;
  final ScheduledVisit visit;
  final AppInitRepo _repo;
  final AmcDynamicFormRepository _forms;

  String get _visitId => visit.id ?? '';

  @override
  Future<LoadedForm?> load() async {
    final raw = await _loadSchema();
    if (raw == null || _visitId.isEmpty) return null;
    // Saved on the phone, else the server's report, else the old default.
    final saved =
        await _forms.getInitialFormValues(
          isar: isar,
          scheduledVisitId: _visitId,
          responsesFromModel: visit.visitReport?.responses,
          userType: USER_TYPES.AMC.name,
        ) ??
        const {'faults_observed': 'YES'};
    final schema = FormSchemaDef.fromTransformed(raw);
    return LoadedForm(
      rawSchema: raw,
      schema: schema,
      values: {for (final f in schema.fields) f.key: initialFormValue(f, saved)},
    );
  }

  /// Old lookup: cached by name, by unique id, else the MDMS document
  /// transformed (and cached) now.
  Future<Map<String, dynamic>?> _loadSchema() async {
    final cached = await _repo.loadByName(kAmcFormSchema) ?? await _repo.loadByUniqueIdentifier(kAmcFormSchema);
    if (cached != null) return cached;
    try {
      final docs = await _repo.searchAMCFormConfigsRaw(
        const MdmsRequestModel(
          mdmsCriteria: MdmsCriteriaModel(
            tenantId: 'in',
            schemaCode: 'common-masters.AMCFormSchema',
            moduleDetails: [],
          ),
        ),
        useCacheRead: true,
      );
      final doc =
          docs.where((d) => d['uniqueIdentifier']?.toString() == kAmcFormSchema).firstOrNull ??
          docs.where((d) => d['data']?['name']?.toString() == kAmcFormSchema).firstOrNull;
      if (doc == null) return null;
      final transformed = transformSelcoFormMdmsDocToSchema(doc);
      final uid = doc['uniqueIdentifier']?.toString();
      if (uid != null && uid.isNotEmpty) transformed['uniqueIdentifier'] = uid;
      await _repo.upsertTransformedSchema(transformed);
      return transformed;
    } catch (e) {
      AppLogger.instance.info('AMC form schema load failed: $e');
      return null;
    }
  }

  /// Old "Next" on the last page: the form document, then the visit's
  /// key/value map (blank values left out).
  @override
  Future<void> save(LoadedForm form, Map<String, dynamic> values) async {
    final flat = <String, dynamic>{for (final f in form.schema.fields) f.key: formValueToStore(f, values[f.key])};
    final withValues = injectValuesIntoRawDoc(rawDoc: form.rawSchema, flatValues: flat);
    await _forms.saveLocal(
      isar: isar,
      scheduledVisitId: _visitId,
      schemaKey: kAmcFormSchema,
      rawDocWithValues: withValues,
      facilityId: null,
      assignUserUuid: await SecureStore().getSelectedIndividual(),
      formName: kAmcFormSchema,
    );
    final update = Map<String, dynamic>.from(extractKVFromRawDoc(withValues))
      ..removeWhere((k, v) => v is String && v.trim().isEmpty);
    await _forms.mergeKvForEntryKey(
      isar: isar,
      scheduledVisitId: _visitId,
      userType: USER_TYPES.AMC.name,
      kvUpdate: update,
    );
  }
}
