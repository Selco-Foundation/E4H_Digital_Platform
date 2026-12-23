import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:isar_community/isar.dart';
import 'package:selco/data/nosql/cache_add_new_asset.dart';
import 'package:selco/data/nosql/cache_asset_count.dart';
import 'package:selco/data/nosql/cache_asset_detail.dart';
import 'package:selco/data/nosql/cache_media_upload.dart';
import 'package:selco/data/nosql/cache_prefilled_activity_facility.dart';
import 'package:selco/features/report/unit_store.dart';
import 'package:selco/repositories/activity_facility_repo.dart';

import '../support/offline_isar.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  late Directory dir;
  late Isar isar;
  late UnitStore store;

  setUpAll(initializeOfflineIsar);

  setUp(() async {
    dir = await Directory.systemTemp.createTemp('unit-store');
    isar = await Isar.open(
      [CacheAddNewAssetSchema, CacheAssetCountSchema, CacheAssetDetailSchema, CacheMediaUploadSchema, CachePrefilledActivityFacilitySchema],
      directory: dir.path,
      name: 'unit-store',
      inspector: false,
    );
    store = UnitStore(isar);
  });

  tearDown(() async {
    await isar.close(deleteFromDisk: true);
    await dir.delete(recursive: true);
  });

  UnitDraft unit(String serial, {String? assetId}) => UnitDraft(
    assetId: assetId,
    serial: serial,
    capacity: '150',
    photoPath: '/p/$serial.jpg',
    latitude: '12.9',
    longitude: '77.5',
  );

  Future<void> save(List<UnitDraft> units, {List<GroupPhoto> photos = const []}) => store.save(
    facilityId: 'af1',
    code: 'BATTERY',
    userType: 'FIELD_STAFF',
    units: units,
    warranty: 'P5Y',
    brand: 'SELCO',
    batteryType: 'Tubular',
    capacityUnit: 'Ah',
    voltageUnit: 'V',
    photos: photos,
  );

  test('save writes the old tables and load reads them back', () async {
    await save(
      [unit('B1', assetId: 'asset-1'), unit('B2')],
      photos: const [GroupPhoto(path: '/p/all.jpg', name: 'all.jpg', latitude: '1', longitude: '2')],
    );

    final count = await isar.cacheAssetCounts.where().findAll();
    expect(count.single.assetType, 'battery');
    expect(count.single.count, 2);
    expect(count.single.progress, 6);

    final assets = await isar.cacheAddNewAssets.where().findAll();
    expect(assets.map((a) => a.serialNumber), ['B1', 'B2']);
    expect(assets.first.assetId, 'asset-1');
    expect(assets.first.batteryCapacity, '150');
    expect(assets.first.batteryType, 'Tubular');
    expect(assets.first.itemNumber, '150');

    final data = await store.load('af1', 'BATTERY');
    expect(data.count, 2);
    expect(data.warranty, 'P5Y');
    expect(data.brand, 'SELCO');
    expect(data.batteryType, 'Tubular');
    expect(data.units.map((u) => u.serial), ['B1', 'B2']);
    expect(data.photos.single.name, 'all.jpg');

    // Marked as edited on the phone, so opening the report does not copy the
    // server's units over these (rejected reports).
    expect(await PrefilledActivityFacilityRepository(isar).exists(activityFacilityId: 'af1', userType: 'FIELD_STAFF'), isTrue);
  });

  test('saving again replaces units, photos and videos', () async {
    const v1 = GroupPhoto(path: '/p/v1.mp4', name: 'v1.mp4', latitude: '1', longitude: '2');
    await store.save(
      facilityId: 'af1',
      code: 'BATTERY',
      userType: 'FIELD_STAFF',
      units: [unit('B1'), unit('B2')],
      warranty: 'P5Y',
      brand: 'SELCO',
      batteryType: 'Tubular',
      capacityUnit: 'Ah',
      voltageUnit: 'V',
      photos: const [GroupPhoto(path: '/p/a.jpg', name: 'a.jpg', latitude: '1', longitude: '2')],
      videos: const [v1],
    );
    var data = await store.load('af1', 'BATTERY');
    expect(data.videos.single.name, 'v1.mp4');
    expect(data.photos.single.name, 'a.jpg');

    // Saving with no videos (the field is optional) removes them.
    await save([unit('B9')], photos: const [GroupPhoto(path: '/p/b.jpg', name: 'b.jpg', latitude: '1', longitude: '2')]);
    final assets = await isar.cacheAddNewAssets.where().findAll();
    expect(assets.map((a) => a.serialNumber), ['B9']);
    final media = await isar.cacheMediaUploads.where().findAll();
    expect(media.map((m) => '${m.itemType}:${m.itemNumber}'), ['image:b.jpg']);
    data = await store.load('af1', 'BATTERY');
    expect(data.videos, isEmpty);
    expect((await isar.cacheAssetCounts.where().findAll()).single.count, 1);
    expect((await isar.cacheAssetDetails.where().findAll()).length, 1);
  });
}
