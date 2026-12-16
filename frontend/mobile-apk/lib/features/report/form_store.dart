import 'package:isar_community/isar.dart';

import '../../data/secure_storage/secureStore.dart';
import '../../model/appconfig/mdmsRequest.dart';
import '../../repositories/activity_facility_repo.dart';
import '../../repositories/app_init_repo.dart';
import '../../repositories/dynamic_form_repo.dart';
import '../../utils/utils.dart';
import 'form_schema.dart';

/// A form ready to show: its schema (as stored by the old page) and the
/// values to start from.
class LoadedForm {
  const LoadedForm({required this.rawSchema, required this.schema, required this.values});

  /// The transformed schema document the old page saved values into.
  final Map<String, dynamic> rawSchema;
  final FormSchemaDef schema;
  final Map<String, dynamic> values;
}

/// Where a form screen loads its form from and saves it to (installation
/// BOM forms by default; the AMC visit form passes its own).
/// A save the backend refused. [message] is a key to translate; [field]
/// the field it is about, if any.
class FormSaveError implements Exception {
  const FormSaveError(this.message, {this.field});

  final String message;
  final String? field;
}

abstract class FormBackend {
  /// The form cannot be edited (a sent assessment kept as a draft).
  bool get readOnly => false;

  /// Read-only fields are drawn (disabled) instead of hidden.
  bool get showReadOnlyFields => false;

  /// The form's other rules (lengths, min / max, pattern) are checked too.
  bool get checkRules => false;

  /// Text key for the save button; null: Save.
  String? get saveLabel => null;

  Future<LoadedForm?> load();
  Future<void> save(LoadedForm form, Map<String, dynamic> values);
}

/// Loads and saves an installation's MDMS form (Bill of Material, System
/// Parameters…) with the same steps as the old dynamic form page, so the
/// hub, the old summary, submit and sync see the same data.
class FormStore {
  FormStore(this.isar, {AppInitRepo? repo, BomRepository? bom}) : _repo = repo ?? AppInitRepo(), _bom = bom ?? BomRepository();

  final Isar isar;
  final AppInitRepo _repo;
  final BomRepository _bom;

  /// Null when the form isn't on the phone (MDMS not loaded).
  Future<LoadedForm?> load({
    required String schemaName,
    required String activityFacilityId,
    required String userType,
  }) async {
    final raw = await _loadSchema(schemaName);
    if (raw == null) return null;
    final saved = await _bom.getOrCreateInitialFormValuesForSchema(
      isar: isar,
      activityFacilityId: activityFacilityId,
      userType: userType,
    );
    final schema = FormSchemaDef.fromTransformed(raw);
    return LoadedForm(
      rawSchema: raw,
      schema: schema,
      values: {for (final f in schema.fields) f.key: initialFormValue(f, saved)},
    );
  }

  /// Same lookup as the old page: the cached transformed schema, else the
  /// MDMS document transformed (and cached) now.
  Future<Map<String, dynamic>?> _loadSchema(String schemaName) async {
    final cached = await _repo.loadByName(schemaName);
    if (cached != null) return cached;
    try {
      final docs = await _repo.searchFormConfigsRaw(
        const MdmsRequestModel(
          mdmsCriteria: MdmsCriteriaModel(
            tenantId: 'in',
            schemaCode: 'common-masters.BOMFormSchema',
            moduleDetails: [],
          ),
        ),
        useCacheRead: true,
      );
      final doc = docs.where((d) => d['data']?['name']?.toString() == schemaName).firstOrNull;
      if (doc == null) return null;
      final transformed = transformSelcoFormMdmsDocToSchema(doc);
      final uid = doc['uniqueIdentifier']?.toString();
      if (uid != null && uid.isNotEmpty) transformed['uniqueIdentifier'] = uid;
      await _repo.upsertTransformedSchema(transformed);
      return transformed;
    } catch (_) {
      return null;
    }
  }

  /// Saves every field of the form (hidden ones keep their value), as the
  /// old page's "Submit": the form document, the installation's key/value
  /// map, and the "prefilled" mark when something changed.
  Future<void> save({
    required LoadedForm form,
    required String schemaName,
    required String activityFacilityId,
    required String userType,
    required Map<String, dynamic> values,
  }) async {
    final flat = <String, dynamic>{
      for (final f in form.schema.fields) f.key: formValueToStore(f, values[f.key]),
    };
    final withValues = injectValuesIntoRawDoc(rawDoc: form.rawSchema, flatValues: flat);
    await _bom.saveLocal(
      isar: isar,
      activityFacilityId: activityFacilityId,
      schemaKey: schemaName,
      rawDocWithValues: withValues,
      facilityId: null,
      assignUserUuid: await SecureStore().getSelectedIndividual(),
      bomName: schemaName,
    );

    final update = extractKVFromRawDoc(withValues);
    final existing =
        await _bom.getProjectBomKV(isar: isar, activityFacilityId: activityFacilityId, userType: userType) ??
        const <String, dynamic>{};
    final changed = update.entries.any((e) {
      if (!existing.containsKey(e.key)) return true;
      final prev = existing[e.key];
      if (prev is num && e.value is num) return prev != e.value;
      return (prev?.toString() ?? '') != (e.value?.toString() ?? '');
    });
    await _bom.mergeKvForEntryKey(isar: isar, projectId: activityFacilityId, userType: userType, kvUpdate: update);
    if (changed) {
      await PrefilledActivityFacilityRepository(isar).addOrTouch(activityFacilityId: activityFacilityId, userType: userType);
    }
  }
}
