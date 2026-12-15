import 'package:isar_community/isar.dart';

import '../../repositories/activity_facility_repo.dart';
import '../../repositories/asset_handover_document_repo.dart';
import '../../repositories/installation_completion_certificate_repo.dart';
import '../../repositories/warranty_card_repo.dart';
import '../../utils/utils.dart';

/// The three document steps; the old app had one page (and one table) each.
enum ReportDocument { warrantyCard, handover, certificate }

/// Old limits of each document page: up to 3 files, photos or PDFs, 5 MB each.
const kReportDocumentMaxFiles = 3;

/// A saved document file. [path] is a local path or a filestore id.
class StoredDocument {
  const StoredDocument({required this.path, required this.name, required this.pdf, this.latitude, this.longitude});

  final String path;
  final String name;
  final bool pdf;
  final String? latitude;
  final String? longitude;
}

/// Loads and saves a document step in the old page's table, so the old
/// summary, submit and sync read it unchanged.
class DocumentStore {
  DocumentStore(this._isar);

  final Isar _isar;

  Future<List<StoredDocument>> load(ReportDocument kind, String activityFacilityId) async {
    final rows = switch (kind) {
      ReportDocument.warrantyCard => [
        for (final r in await WarrantyCardRepository(_isar).getCachedFiles(activityFacilityId: activityFacilityId))
          (r.filePath, r.fileName, r.fileType, r.index, r.latitude, r.longitude),
      ],
      ReportDocument.handover => [
        for (final r in await AssetHandoverDocumentRepository(_isar).getCachedFiles(activityFacilityId: activityFacilityId))
          (r.filePath, r.fileName, r.fileType, r.index, r.latitude, r.longitude),
      ],
      ReportDocument.certificate => [
        for (final r in await InstallationCompletionCertificateRepository(
          _isar,
        ).getCachedFiles(activityFacilityId: activityFacilityId))
          (r.filePath, r.fileName, r.fileType, r.index, r.latitude, r.longitude),
      ],
    };
    rows.sort((a, b) => (a.$4 ?? 0).compareTo(b.$4 ?? 0));
    return [
      for (final (path, name, type, _, lat, lng) in rows)
        StoredDocument(
          path: path,
          name: (name ?? '').trim().isNotEmpty ? name!.trim() : _basename(path),
          pdf: _isPdf(type, name ?? path),
          latitude: lat,
          longitude: lng,
        ),
    ];
  }

  /// Replaces the step's files, in order, as the old page did.
  Future<void> save({
    required ReportDocument kind,
    required String activityFacilityId,
    required String userType,
    required List<StoredDocument> files,
    required String latitude,
    required String longitude,
  }) async {
    String lat(StoredDocument f) => f.latitude ?? latitude;
    String lng(StoredDocument f) => f.longitude ?? longitude;
    String type(StoredDocument f) => f.pdf ? 'pdf' : 'image';
    switch (kind) {
      case ReportDocument.warrantyCard:
        await WarrantyCardRepository(_isar).replaceAllForProject(
          activityFacilityId: activityFacilityId,
          files: [
            for (final (i, f) in files.indexed)
              WarrantyCardInput(
                activityFacilityId: activityFacilityId,
                userType: userType,
                filePath: f.path,
                fileName: f.name,
                fileType: type(f),
                latitude: lat(f),
                longitude: lng(f),
                index: i,
              ),
          ],
        );
      case ReportDocument.handover:
        await AssetHandoverDocumentRepository(_isar).replaceAllForProject(
          activityFacilityId: activityFacilityId,
          files: [
            for (final (i, f) in files.indexed)
              AssetHandoverDocumentInput(
                activityFacilityId: activityFacilityId,
                userType: userType,
                filePath: f.path,
                fileName: f.name,
                fileType: type(f),
                latitude: lat(f),
                longitude: lng(f),
                index: i,
              ),
          ],
        );
      case ReportDocument.certificate:
        await InstallationCompletionCertificateRepository(_isar).replaceAllForProject(
          activityFacilityId: activityFacilityId,
          files: [
            for (final (i, f) in files.indexed)
              InstallationCompletionCertificateInput(
                activityFacilityId: activityFacilityId,
                userType: userType,
                filePath: f.path,
                fileName: f.name,
                fileType: type(f),
                latitude: lat(f),
                longitude: lng(f),
                index: i,
              ),
          ],
        );
    }
    await PrefilledActivityFacilityRepository(_isar).addOrTouch(activityFacilityId: activityFacilityId, userType: userType);
  }
}

bool _isPdf(String type, String name) {
  var t = normalizeCertificateFileType(type);
  if (t == 'unknown') t = normalizeCertificateFileType(extensionOfFileName(name));
  return t == 'pdf' || extensionOfFileName(name) == 'pdf';
}

String _basename(String path) {
  final norm = path.replaceAll('\\', '/');
  final i = norm.lastIndexOf('/');
  return i == -1 ? norm : norm.substring(i + 1);
}
