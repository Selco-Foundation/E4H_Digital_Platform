import 'package:isar_community/isar.dart';

import '../../data/nosql/cache_completion_report.dart';
import '../../data/nosql/cache_invoice.dart';
import '../../model/activity_facility_workflow/activity_facility_workflow.dart';
import '../../repositories/asset_handover_document_repo.dart';
import '../../repositories/asset_submission_eligibility_repo.dart';
import '../../repositories/installation_completion_certificate_repo.dart';
import '../../repositories/installation_images_repo.dart';
import '../../repositories/warranty_card_repo.dart';
import '../../utils/required_bom_form_key_validation.dart';
import '../../utils/utils.dart';
import 'document_store.dart';

/// What the Invoice and Send screen saved for an installation.
class InvoiceData {
  const InvoiceData({this.file, this.number = ''});

  final StoredDocument? file;
  final String number;
}

/// Why Send is blocked, per the old summary's rules.
enum SendBlock { units, photos, certificate, handover, warrantyCard, bomFields }

class SendCheck {
  const SendCheck(this.blocks, {this.bomMessages = const []});

  final Set<SendBlock> blocks;

  /// Localisation keys of the BOM fields still empty (supervisor rule).
  final List<String> bomMessages;

  bool get ok => blocks.isEmpty;
}

/// Invoice (new table), the optional extra files (old completion reports,
/// sent as INSTALLATION_REPORT) and the old summary's submit checks.
class SendStore {
  SendStore(this._isar);

  final Isar _isar;

  Future<InvoiceData> loadInvoice(String activityFacilityId) async {
    final row = await _isar.cacheInvoices.where().activityFacilityIdEqualTo(activityFacilityId).findFirst();
    if (row == null) return const InvoiceData();
    final path = row.filePath ?? '';
    return InvoiceData(
      file: path.isEmpty
          ? null
          : StoredDocument(
              path: path,
              name: (row.fileName ?? '').isEmpty ? path.split('/').last : row.fileName!,
              pdf: row.fileType == 'pdf',
              latitude: row.latitude,
              longitude: row.longitude,
            ),
      number: row.number ?? '',
    );
  }

  Future<void> saveInvoice({
    required String activityFacilityId,
    required String userType,
    required InvoiceData invoice,
    required String latitude,
    required String longitude,
  }) async {
    final f = invoice.file;
    await _isar.writeTxn(() async {
      await _isar.cacheInvoices.put(
        CacheInvoice(
          activityFacilityId: activityFacilityId,
          userType: userType,
          filePath: f?.path,
          fileName: f?.name,
          fileType: f == null ? 'unknown' : (f.pdf ? 'pdf' : 'image'),
          number: invoice.number.trim(),
          latitude: f?.latitude ?? latitude,
          longitude: f?.longitude ?? longitude,
        )..updatedAt = DateTime.now(),
      );
    });
  }

  /// Extra files as the old summary listed them: saved on the phone plus
  /// INSTALLATION_REPORT documents already on the report.
  Future<List<StoredDocument>> loadOtherFiles(String activityFacilityId, ActivityFacilityWorkflow workflow) async {
    final reports = await loadInitialCompletion(
      isar: _isar,
      projectId: activityFacilityId,
      activityFacilityWorkflow: workflow,
    );
    return [
      for (final r in reports)
        StoredDocument(path: r.source, name: r.fileName, pdf: r.fileType == 'pdf'),
    ];
  }

  /// Replaces the extra files, as the old summary did on Submit. Saving an
  /// empty list keeps one row with no file, so the server's files do not
  /// come back on the next visit (sending skips rows with no file).
  Future<void> saveOtherFiles({
    required String activityFacilityId,
    required List<StoredDocument> files,
    required String latitude,
    required String longitude,
  }) async {
    await _isar.writeTxn(() async {
      await _isar.cacheCompletionReports.where().activityFacilityIdEqualTo(activityFacilityId).deleteAll();
      for (final f in files) {
        await _isar.cacheCompletionReports.put(
          CacheCompletionReport(
            activityFacilityId: activityFacilityId,
            filePath: f.path,
            entryId: '$activityFacilityId::${f.path}',
            fileName: f.name,
            fileType: f.pdf ? 'pdf' : inferFileTypeFromName(f.name),
            latitude: f.latitude ?? latitude,
            longitude: f.longitude ?? longitude,
          )..createdAt = DateTime.now(),
        );
      }
      if (files.isEmpty) {
        await _isar.cacheCompletionReports.put(
          CacheCompletionReport(
            activityFacilityId: activityFacilityId,
            filePath: '',
            entryId: '$activityFacilityId::',
            fileName: '',
            fileType: 'unknown',
            latitude: latitude,
            longitude: longitude,
          )..createdAt = DateTime.now(),
        );
      }
    });
  }

  /// The old summary's rules: units must be ready for everyone; supervisors
  /// (outside rectification) also need photos, certificate, handover,
  /// warranty card and the required BOM fields.
  Future<SendCheck> check({
    required String activityFacilityId,
    required String userType,
    required bool rectification,
    required String? systemCode,
  }) async {
    final blocks = <SendBlock>{};
    if (!await AssetSubmissionEligibilityRepository(_isar).hasReadyAssets(
      activityFacilityId,
      allowZeroAssets: rectification,
    )) {
      blocks.add(SendBlock.units);
    }
    var bom = const <String>[];
    if (userType == USER_TYPES.SUPERVISOR.name && !rectification) {
      if (!await InstallationImagesRepository(_isar).hasCachedImages(activityFacilityId: activityFacilityId)) {
        blocks.add(SendBlock.photos);
      }
      if (!await InstallationCompletionCertificateRepository(_isar).hasCachedFiles(activityFacilityId: activityFacilityId)) {
        blocks.add(SendBlock.certificate);
      }
      if (!await AssetHandoverDocumentRepository(_isar).hasCachedFiles(activityFacilityId: activityFacilityId)) {
        blocks.add(SendBlock.handover);
      }
      if (!await WarrantyCardRepository(_isar).hasCachedFiles(activityFacilityId: activityFacilityId)) {
        blocks.add(SendBlock.warrantyCard);
      }
      final missing = await missingRequiredBomFormKeysMessage(
        isar: _isar,
        activityFacilityId: activityFacilityId,
        userType: userType,
        systemCode: systemCode,
      );
      if (missing != null) {
        blocks.add(SendBlock.bomFields);
        bom = missing.missingMessages;
      }
    }
    return SendCheck(blocks, bomMessages: bom);
  }
}
