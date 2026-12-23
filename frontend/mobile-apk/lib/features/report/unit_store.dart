import 'package:isar_community/isar.dart';

import '../../data/nosql/cache_add_new_asset.dart';
import '../../data/nosql/cache_asset_count.dart';
import '../../data/nosql/cache_asset_detail.dart';
import '../../data/nosql/cache_media_upload.dart';
import '../../repositories/activity_facility_repo.dart';

/// One unit (battery, inverter or panel) on the unit page.
class UnitDraft {
  UnitDraft({
    this.assetId,
    this.documentId,
    this.serial = '',
    this.capacity = '',
    this.photoPath,
    this.latitude,
    this.longitude,
    this.batteryVoltage,
    this.currentUnit,
  });

  /// Kept from the saved unit so the server record is updated, not duplicated.
  final String? assetId;
  final String? documentId;
  String serial;
  String capacity;
  String? photoPath;
  String? latitude;
  String? longitude;
  final String? batteryVoltage;
  final String? currentUnit;

  bool get hasPhoto => (photoPath ?? '').isNotEmpty && (latitude ?? '').isNotEmpty && (longitude ?? '').isNotEmpty;
  bool get complete => serial.trim().isNotEmpty && hasPhoto && capacity.trim().isNotEmpty;
}

/// A photo of all units of the type together (old "media upload" step).
class GroupPhoto {
  const GroupPhoto({required this.path, required this.name, required this.latitude, required this.longitude});

  final String path;
  final String name;
  final String latitude;
  final String longitude;
}

/// What the unit page shows when it opens.
class UnitStepData {
  const UnitStepData({
    required this.count,
    required this.units,
    required this.warranty,
    required this.brand,
    required this.batteryType,
    required this.photos,
    this.videos = const [],
  });

  /// Required number of units; 0 when not set yet.
  final int count;
  final List<UnitDraft> units;
  final String? warranty;
  final String? brand;
  final String? batteryType;
  final List<GroupPhoto> photos;

  /// Optional videos of all units (same record shape as the photos).
  final List<GroupPhoto> videos;
}

/// Reads and writes one unit type of a report in the same phone tables, with
/// the same rules, as the old pages (asset type detail, add new asset, media
/// upload), so the old summary, submit and sync keep working.
class UnitStore {
  UnitStore(this.isar);

  final Isar isar;

  /// Old table keys are lower case: battery, inverter, panel.
  static String typeKey(String code) => code.trim().toLowerCase();

  /// The latest count row for the type, as the old count bloc picks it.
  static CacheAssetCount? _latestCount(List<CacheAssetCount> rows, String type) {
    CacheAssetCount? best;
    for (final r in rows) {
      if (typeKey(r.assetType) != type) continue;
      final t = r.updatedAt ?? r.createdAt;
      if (best == null || t.isAfter(best.updatedAt ?? best.createdAt)) best = r;
    }
    return best;
  }

  Future<UnitStepData> load(String facilityId, String code) async {
    final type = typeKey(code);
    final counts = await isar.cacheAssetCounts.where().activityFacilityIdEqualTo(facilityId).findAll();
    final assets = await isar.cacheAddNewAssets
        .where()
        .activityFacilityIdEqualTo(facilityId)
        .filter()
        .assetTypeEqualTo(type)
        .findAll()
      ..sort((a, b) => a.id.compareTo(b.id));
    final detail = await isar.cacheAssetDetails
        .where()
        .activityFacilityIdEqualTo(facilityId)
        .filter()
        .assetTypeEqualTo(type)
        .findFirst();
    final media = await isar.cacheMediaUploads
        .where()
        .activityFacilityIdEqualTo(facilityId)
        .filter()
        .assetTypeEqualTo(type)
        .findAll()
      ..sort((a, b) => a.id.compareTo(b.id));

    return UnitStepData(
      count: _latestCount(counts, type)?.count ?? 0,
      units: [
        for (final a in assets)
          UnitDraft(
            assetId: a.assetId,
            documentId: a.documentId,
            serial: a.serialNumber,
            capacity: switch (type) {
              'battery' => a.batteryCapacity ?? a.capacity,
              'panel' => a.panelCapacity ?? a.capacity,
              'inverter' => a.inverterCapacity ?? a.capacity,
              _ => a.capacity,
            },
            photoPath: a.photoPath,
            latitude: a.latitude,
            longitude: a.longitude,
            batteryVoltage: a.batteryVoltage,
            currentUnit: a.currentUnit,
          ),
      ],
      warranty: _blankToNull(detail?.warranty),
      brand: _blankToNull(detail?.brand),
      batteryType: _blankToNull(assets.firstOrNull?.batteryType),
      photos: [
        for (final m in media.where((m) => m.itemType == 'image'))
          GroupPhoto(path: m.filePath, name: m.itemNumber, latitude: m.latitude, longitude: m.longitude),
      ],
      videos: [
        for (final m in media.where((m) => m.itemType == 'video'))
          GroupPhoto(path: m.filePath, name: m.itemNumber, latitude: m.latitude, longitude: m.longitude),
      ],
    );
  }

  /// Saves everything in one transaction: count and progress, warranty and
  /// make, the units (replacing the type's units) and the group photos
  /// and videos (replacing the type's media).
  Future<void> save({
    required String facilityId,
    required String code,
    required String userType,
    required List<UnitDraft> units,
    required String warranty,
    required String brand,
    required String? batteryType,
    required String capacityUnit,
    required String voltageUnit,
    required List<GroupPhoto> photos,
    List<GroupPhoto> videos = const [],
  }) async {
    final type = typeKey(code);
    final now = DateTime.now();
    await isar.writeTxn(() async {
      // Count + progress 6 (= units and media done in the old flow).
      final counts = await isar.cacheAssetCounts.where().activityFacilityIdEqualTo(facilityId).findAll();
      final count = _latestCount(counts, type) ??
          CacheAssetCount(activityFacilityId: facilityId, assetType: type);
      count
        ..assetType = type
        ..count = units.length
        ..progress = 6
        ..updatedAt = now;
      await isar.cacheAssetCounts.put(count);

      // Warranty and make (the old detail page kept warrantyStartDate as is).
      final detail = await isar.cacheAssetDetails
              .where()
              .activityFacilityIdEqualTo(facilityId)
              .filter()
              .assetTypeEqualTo(type)
              .findFirst() ??
          CacheAssetDetail(activityFacilityId: facilityId, assetType: type, brand: brand);
      detail
        ..warranty = warranty
        ..brand = brand
        ..updatedAt = now;
      await isar.cacheAssetDetails.put(detail);

      // Units: same replace-all as the old add new asset page.
      await isar.cacheAddNewAssets
          .where()
          .activityFacilityIdEqualTo(facilityId)
          .filter()
          .assetTypeEqualTo(type)
          .deleteAll();
      await isar.cacheAddNewAssets.putAll([
        for (final u in units)
          CacheAddNewAsset(
            assetId: u.assetId,
            documentId: u.documentId,
            activityFacilityId: facilityId,
            assetType: type,
            itemNumber: u.capacity,
            serialNumber: u.serial.trim(),
            documentType: 'ASSET',
            photoPath: u.photoPath!,
            latitude: u.latitude!,
            longitude: u.longitude!,
            capacity: u.capacity,
            capacityUnit: capacityUnit,
            panelCapacity: type == 'panel' ? u.capacity : null,
            batteryCapacity: type == 'battery' ? u.capacity : null,
            batteryVoltage: u.batteryVoltage,
            batteryType: type == 'battery' ? batteryType : null,
            voltageUnit: voltageUnit,
            inverterCapacity: type == 'inverter' ? u.capacity : null,
            inverterCapacityUnit: capacityUnit,
            currentUnit: u.currentUnit,
          ),
      ]);

      // Group photos and videos: same delete-all + add as the old media page.
      await isar.cacheMediaUploads
          .where()
          .activityFacilityIdEqualTo(facilityId)
          .filter()
          .assetTypeEqualTo(type)
          .deleteAll();
      await isar.cacheMediaUploads.putAll([
        for (final (kind, items) in [('image', photos), ('video', videos)])
          for (final p in items)
            CacheMediaUpload(
              activityFacilityId: facilityId,
              assetType: type,
              itemNumber: p.name,
              itemType: kind,
              filePath: p.path,
              latitude: p.latitude,
              longitude: p.longitude,
              userType: userType,
            ),
      ]);
    });
    // Marks the report as edited on this phone, as the photo, document and
    // form saves do: opening the report then no longer copies the server's
    // units over these (syncRemoteToLocal), e.g. while fixing a rejection.
    await PrefilledActivityFacilityRepository(isar).addOrTouch(activityFacilityId: facilityId, userType: userType);
  }

  static String? _blankToNull(String? s) => (s ?? '').trim().isEmpty ? null : s!.trim();
}
