import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:isar_community/isar.dart';
import 'package:selco/data/nosql/cache_asset_handover_document.dart';
import 'package:selco/data/nosql/cache_installation_completion_certificate.dart';
import 'package:selco/data/nosql/cache_installation_image.dart';
import 'package:selco/data/nosql/cache_prefilled_activity_facility.dart';
import 'package:selco/data/nosql/cache_warranty_card.dart';
import 'package:selco/features/report/document_store.dart';
import 'package:selco/features/report/photo_store.dart';

import '../support/offline_isar.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  late Directory dir;
  late Isar isar;

  setUpAll(initializeOfflineIsar);

  setUp(() async {
    dir = await Directory.systemTemp.createTemp('photo-doc-store');
    isar = await Isar.open(
      [
        CacheInstallationImageSchema,
        CacheWarrantyCardSchema,
        CacheAssetHandoverDocumentSchema,
        CacheInstallationCompletionCertificateSchema,
        CachePrefilledActivityFacilitySchema,
      ],
      directory: dir.path,
      name: 'photo-doc-store',
      inspector: false,
    );
  });

  tearDown(() async {
    await isar.close(deleteFromDisk: true);
    await dir.delete(recursive: true);
  });

  const uuid = '1b4e28ba-2fa1-11d2-883f-0016d3cca427';
  const groups = [
    PhotoGroup(code: 'EARTHING', title: 'Earthing pits', need: 1, order: '9'),
    PhotoGroup(code: 'ACDB', title: 'ACDB', need: 3, order: '14'),
  ];

  test('photos replace the old rows, keep filestore ids and their location', () async {
    final store = PhotoStore(isar);
    await store.save(
      activityFacilityId: 'af1',
      userType: 'FIELD_STAFF',
      groups: groups,
      photos: {
        'EARTHING': [const StoredPhoto(path: uuid, latitude: '1', longitude: '2')],
        'ACDB': [const StoredPhoto(path: '/p/a.jpg'), const StoredPhoto(path: '/p/b.jpg')],
      },
      latitude: '12.9',
      longitude: '77.5',
    );
    // Saving again replaces everything (old page behaviour).
    await store.save(
      activityFacilityId: 'af1',
      userType: 'FIELD_STAFF',
      groups: groups,
      photos: {
        'EARTHING': [const StoredPhoto(path: uuid, latitude: '1', longitude: '2')],
        'ACDB': [const StoredPhoto(path: '/p/b.jpg')],
      },
      latitude: '12.9',
      longitude: '77.5',
    );

    final rows = await isar.cacheInstallationImages.where().findAll();
    expect(rows, hasLength(2));
    final earthing = rows.firstWhere((r) => r.code == 'EARTHING');
    expect([earthing.photoPath, earthing.order, earthing.latitude, earthing.longitude], [uuid, '9', '1', '2']);
    final acdb = rows.firstWhere((r) => r.code == 'ACDB');
    expect([acdb.photoPath, acdb.order, acdb.latitude, acdb.longitude], ['/p/b.jpg', '14', '12.9', '77.5']);

    final loaded = await store.load('af1');
    expect(loaded['ACDB']!.single.path, '/p/b.jpg');
    expect(loaded['EARTHING']!.single.path, uuid);
    expect(await isar.cachePrefilledActivityFacilitys.count(), 1);
  });

  for (final kind in ReportDocument.values) {
    test('${kind.name}: files keep order, type and name', () async {
      final store = DocumentStore(isar);
      await store.save(
        kind: kind,
        activityFacilityId: 'af1',
        userType: 'SUPERVISOR',
        files: const [
          StoredDocument(path: '/p/card.pdf', name: 'card.pdf', pdf: true),
          StoredDocument(path: uuid, name: 'photo.jpg', pdf: false, latitude: '1', longitude: '2'),
        ],
        latitude: '12.9',
        longitude: '77.5',
      );
      final files = await store.load(kind, 'af1');
      expect([for (final f in files) (f.path, f.name, f.pdf)], [('/p/card.pdf', 'card.pdf', true), (uuid, 'photo.jpg', false)]);
      expect([files[0].latitude, files[1].latitude], ['12.9', '1']);
      // Other document kinds are untouched.
      for (final other in ReportDocument.values.where((k) => k != kind)) {
        expect(await store.load(other, 'af1'), isEmpty);
      }
    });
  }
}
