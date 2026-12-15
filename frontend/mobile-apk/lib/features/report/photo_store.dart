import 'package:isar_community/isar.dart';

import '../../data/nosql/cache_installation_image.dart';
import '../../model/installation_images/installation_images.dart';
import '../../repositories/activity_facility_repo.dart';
import '../../repositories/installation_images_repo.dart';

/// One photo group of the Photos step (MDMS common-masters.InstallationImages
/// for the installation's system), e.g. "Earthing pits", 1 photo needed.
class PhotoGroup {
  const PhotoGroup({required this.code, required this.title, required this.need, required this.order});

  factory PhotoGroup.fromItem(InstallationImageItem item, String systemType) =>
      PhotoGroup(code: item.code, title: item.description, need: item.requiredCount, order: item.orderLabel(systemType) ?? '');

  final String code;
  final String title;
  final int need;

  /// Order label the old page saved with each photo ("3", "4.1").
  final String order;
}

/// A saved photo: [path] is what the phone stores (a local path, or a
/// filestore id once the photo came from the server).
class StoredPhoto {
  const StoredPhoto({required this.path, this.latitude, this.longitude});

  final String path;
  final String? latitude;
  final String? longitude;
}

/// Loads and saves the Photos step in the old page's table
/// (CacheInstallationImage), so the old summary, submit and sync read it.
class PhotoStore {
  PhotoStore(this._isar, {InstallationImagesRepository? repository})
    : _repo = repository ?? InstallationImagesRepository(_isar);

  final Isar _isar;
  final InstallationImagesRepository _repo;

  Future<List<PhotoGroup>> groups(String systemType) async {
    final items = await _repo.fetchMdms(systemType: systemType);
    return [for (final i in items) PhotoGroup.fromItem(i, systemType)];
  }

  /// Saved photos per group code, oldest first.
  Future<Map<String, List<StoredPhoto>>> load(String activityFacilityId) async {
    final rows = await _isar.cacheInstallationImages.where().activityFacilityIdEqualTo(activityFacilityId).findAll();
    rows.sort((a, b) => a.id.compareTo(b.id));
    final out = <String, List<StoredPhoto>>{};
    for (final r in rows) {
      out.putIfAbsent(r.code, () => []).add(StoredPhoto(path: r.photoPath, latitude: r.latitude, longitude: r.longitude));
    }
    return out;
  }

  /// Replaces every saved photo of the installation, as the old page did. A
  /// photo keeps its stored path (a filestore id is not uploaded again) and
  /// the location it was taken at; new photos get [latitude] / [longitude].
  Future<void> save({
    required String activityFacilityId,
    required String userType,
    required List<PhotoGroup> groups,
    required Map<String, List<StoredPhoto>> photos,
    required String latitude,
    required String longitude,
  }) async {
    final order = {for (final g in groups) g.code: g.order};
    await _isar.writeTxn(() async {
      await _isar.cacheInstallationImages.where().activityFacilityIdEqualTo(activityFacilityId).deleteAll();
      for (final MapEntry(key: code, value: list) in photos.entries) {
        for (final p in list) {
          await _isar.cacheInstallationImages.put(
            CacheInstallationImage(
              activityFacilityId: activityFacilityId,
              userType: userType,
              code: code,
              order: order[code] ?? '',
              photoPath: p.path,
              latitude: p.latitude ?? latitude,
              longitude: p.longitude ?? longitude,
            ),
          );
        }
      }
    });
    await PrefilledActivityFacilityRepository(_isar).addOrTouch(activityFacilityId: activityFacilityId, userType: userType);
  }
}
