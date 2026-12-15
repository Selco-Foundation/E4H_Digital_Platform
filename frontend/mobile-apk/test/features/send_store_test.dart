import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:isar_community/isar.dart';
import 'package:selco/data/nosql/cache_add_new_asset.dart';
import 'package:selco/data/nosql/cache_asset_count.dart';
import 'package:selco/data/nosql/cache_completion_report.dart';
import 'package:selco/data/nosql/cache_invoice.dart';
import 'package:selco/features/report/document_store.dart';
import 'package:selco/features/report/send_store.dart';
import 'package:selco/repositories/activity_facility_repo.dart';
import 'package:selco/utils/utils.dart';

import '../support/offline_isar.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  late Directory dir;
  late Isar isar;
  late SendStore store;

  setUpAll(initializeOfflineIsar);

  setUp(() async {
    dir = await Directory.systemTemp.createTemp('send-store');
    isar = await Isar.open(
      [CacheInvoiceSchema, CacheCompletionReportSchema, CacheAssetCountSchema, CacheAddNewAssetSchema],
      directory: dir.path,
      name: 'send-store',
      inspector: false,
    );
    store = SendStore(isar);
  });

  tearDown(() async {
    await isar.close(deleteFromDisk: true);
    await dir.delete(recursive: true);
  });

  test('invoice is saved once per installation and read back', () async {
    expect((await store.loadInvoice('af1')).file, isNull);
    for (final number in ['INV-1', ' INV-30981 ']) {
      await store.saveInvoice(
        activityFacilityId: 'af1',
        userType: 'FIELD_STAFF',
        invoice: InvoiceData(file: const StoredDocument(path: '/p/inv.pdf', name: 'inv.pdf', pdf: true), number: number),
        latitude: '12.9',
        longitude: '77.5',
      );
    }
    expect(await isar.cacheInvoices.count(), 1);
    final inv = await store.loadInvoice('af1');
    expect([inv.file!.path, inv.file!.name, inv.file!.pdf, inv.number], ['/p/inv.pdf', 'inv.pdf', true, 'INV-30981']);
  });

  test('extra files replace the old completion reports', () async {
    for (final files in [
      const [StoredDocument(path: '/p/a.jpg', name: 'a.jpg', pdf: false)],
      const [StoredDocument(path: '/p/b.pdf', name: 'b.pdf', pdf: true)],
    ]) {
      await store.saveOtherFiles(activityFacilityId: 'af1', files: files, latitude: '1', longitude: '2');
    }
    final rows = await isar.cacheCompletionReports.where().findAll();
    expect([for (final r in rows) (r.filePath, r.fileType, r.latitude)], [('/p/b.pdf', 'pdf', '1')]);
  });

  test('cleanup after a successful submit also clears the invoice', () async {
    await store.saveInvoice(
      activityFacilityId: 'af1',
      userType: 'FIELD_STAFF',
      invoice: const InvoiceData(number: 'INV-1'),
      latitude: '1',
      longitude: '2',
    );
    await CompletionReportRepository(isar).delete(projectId: 'af1');
    expect(await isar.cacheInvoices.count(), 0);
  });

  test('field staff: Send is blocked until every unit type has units', () async {
    Future<SendCheck> check() => store.check(
      activityFacilityId: 'af1',
      userType: USER_TYPES.FIELD_STAFF.name,
      rectification: false,
      systemCode: null,
    );
    expect((await check()).blocks, {SendBlock.units});

    await isar.writeTxn(() async {
      for (final type in ['battery', 'inverter', 'panel']) {
        await isar.cacheAssetCounts.put(CacheAssetCount(activityFacilityId: 'af1', assetType: type, count: 1));
        await isar.cacheAddNewAssets.put(
          CacheAddNewAsset(
            activityFacilityId: 'af1',
            assetType: type,
            itemNumber: '1',
            serialNumber: 'S-$type',
            photoPath: '/p/$type.jpg',
            latitude: '1',
            longitude: '2',
          ),
        );
      }
    });
    expect((await check()).ok, isTrue);
  });
}
