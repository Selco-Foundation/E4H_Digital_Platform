import 'dart:io';

import 'package:isar_community/isar.dart';

import '../../data/nosql/cache_amc_media_upload.dart';
import '../../model/scheduled_visit/scheduled_visit.dart';
import '../../utils/utils.dart';

/// A photo of the AMC visit: a phone path, or a filestore id from the
/// server's report (rework) until it is saved again.
class AmcPhoto {
  const AmcPhoto(this.path, {this.latitude, this.longitude});

  final String path;
  final String? latitude;
  final String? longitude;
}

/// The visit's photos in the old AMC media table, as the old media page kept
/// them (images only, user type AMC).
class AmcPhotoStore {
  AmcPhotoStore(this.isar);

  final Isar isar;
  static final _type = USER_TYPES.AMC.name;

  Future<List<CacheAmcMediaUpload>> _rows(String visitId) => isar.cacheAmcMediaUploads
      .where()
      .scheduledVisitIdEqualTo(visitId)
      .filter()
      .userTypeEqualTo(_type)
      .findAll();

  Future<bool> hasPhotos(String visitId) async => (await _rows(visitId)).any((r) => r.itemType == 'image');

  /// Saved photos; with none on the phone, the server report's documents
  /// (old page: "populate from cache or submitted documents").
  Future<List<AmcPhoto>> load(ScheduledVisit visit) async {
    final id = visit.id ?? '';
    final rows = (await _rows(id)).where((r) => r.itemType == 'image').toList()..sort((a, b) => a.id.compareTo(b.id));
    if (rows.isNotEmpty) {
      return [for (final r in rows) AmcPhoto(r.filePath, latitude: r.latitude, longitude: r.longitude)];
    }
    return [
      for (final d in visit.visitReport?.documents ?? const [])
        if ((d.fileStore ?? '').isNotEmpty) AmcPhoto(d.fileStore!),
    ];
  }

  /// Replaces the visit's photos, as the old Submit did (delete all, add
  /// each copied into the app folder). [files] are phone copies of [photos].
  Future<void> save({
    required String visitId,
    required List<AmcPhoto> photos,
    required List<File?> files,
    required String latitude,
    required String longitude,
  }) async {
    final rows = <CacheAmcMediaUpload>[];
    for (var i = 0; i < photos.length; i++) {
      final f = files[i];
      if (f == null) continue;
      final local = await copyFileToLocalDir(f);
      rows.add(
        CacheAmcMediaUpload(
          scheduledVisitId: visitId,
          itemNumber: local,
          itemType: 'image',
          userType: _type,
          filePath: local,
          latitude: photos[i].latitude ?? latitude,
          longitude: photos[i].longitude ?? longitude,
        ),
      );
    }
    await isar.writeTxn(() async {
      final old = await _rows(visitId);
      await isar.cacheAmcMediaUploads.deleteAll([for (final r in old) r.id]);
      await isar.cacheAmcMediaUploads.putAll(rows);
    });
  }

  /// Before a resend: with no photos on the phone, the server report's photos
  /// are saved again so they go out with the report (the old media page did
  /// this when it was opened). Returns false (and saves nothing) when a photo could not be read.
  Future<bool> keepServerPhotos(ScheduledVisit visit, {required String latitude, required String longitude}) async {
    final id = visit.id ?? '';
    if (await hasPhotos(id)) return true;
    final photos = await load(visit);
    if (photos.isEmpty) return true;
    final files = <File?>[];
    for (final p in photos) {
      try {
        files.add(await getCachedFile(p.path));
      } catch (_) {
        files.add(null);
      }
    }
    // A photo that could not be read: keep nothing rather than send part.
    if (files.contains(null)) return false;
    await save(visitId: id, photos: photos, files: files, latitude: latitude, longitude: longitude);
    return true;
  }
}
