import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:isar_community/isar.dart';

import '../../lib/data/nosql/cache_activity_facility_bom_values.dart';
import '../../lib/data/nosql/cache_activity_facility_workflow.dart';
import '../../lib/data/nosql/cache_bom_doc.dart';
import '../../lib/model/activity_facility/activity_facility.dart';
import '../../lib/repositories/dynamic_form_repo.dart';
import '../../lib/utils/bom_applicability.dart';
import '../../lib/utils/envConfig.dart';
import '../support/offline_isar.dart';

/// Serves a fixed server BOM instead of calling the backend.
class _FakeServerBomRepository extends BomRepository {
  _FakeServerBomRepository(this.serverData);

  Map<String, dynamic>? serverData;

  @override
  Future<Map<String, dynamic>> searchBom({
    required List<String> activityFacilityIds,
    int offset = 0,
    int limit = 100,
  }) async => {
    'bom': [
      if (serverData != null) {'data': serverData},
    ],
  };
}

void main() {
  group('isApplicable', () {
    test('only an explicit No hides a section', () {
      expect(
        isApplicable({bomRmsApplicableKey: 'No'}, bomRmsApplicableKey),
        isFalse,
      );
      expect(
        isApplicable({bomRmsApplicableKey: ' no '}, bomRmsApplicableKey),
        isFalse,
      );
      expect(
        isApplicable({bomRmsApplicableKey: 'Yes'}, bomRmsApplicableKey),
        isTrue,
      );
      expect(
        isApplicable({bomRmsApplicableKey: ''}, bomRmsApplicableKey),
        isTrue,
      );
      expect(isApplicable(const {}, bomRmsApplicableKey), isTrue);
      expect(isApplicable(null, bomRmsApplicableKey), isTrue);
      expect(isApplicable({bomRmsApplicableKey: 'No'}, null), isTrue);
    });

    test('image codes map to their toggles', () {
      expect(
        installationImageApplicabilityKey('15'),
        imagesLightningArrestorApplicableKey,
      );
      expect(
        installationImageApplicabilityKey('38'),
        imagesOutdoorLightApplicableKey,
      );
      expect(installationImageApplicabilityKey('39'), imagesRmsApplicableKey);
      expect(installationImageApplicabilityKey('1'), isNull);
    });
  });

  group('withServerApplicability', () {
    test('sends the server toggles, never the device copy', () {
      final payload = withServerApplicability(
        {
          bomRmsApplicableKey: 'Yes',
          imagesRmsApplicableKey: 'No',
          'rms_serial_number': 'user value',
        },
        {bomRmsApplicableKey: 'No', 'rms_serial_number': 'server value'},
      );
      expect(payload, {
        bomRmsApplicableKey: 'No',
        'rms_serial_number': 'user value',
      });
    });

    test('drops every toggle when the server has no BOM', () {
      expect(
        withServerApplicability({bomRmsApplicableKey: 'No', 'a': 1}, null),
        {'a': 1},
      );
    });
  });

  group('refreshApplicabilityFromServer', () {
    TestWidgetsFlutterBinding.ensureInitialized();
    late Directory directory;
    late Isar isar;

    setUpAll(() async {
      await envConfig.initialize();
      await initializeOfflineIsar();
    });
    setUp(() async {
      directory = await Directory.systemTemp.createTemp('bom-applicability');
      isar = await Isar.open(
        [
          CacheActivityFacilityBomValuesSchema,
          CacheActivityFacilityWorkflowSchema,
          CacheBomDocSchema,
        ],
        directory: directory.path,
        name: 'bom-applicability',
        inspector: false,
      );
    });
    tearDown(() async {
      await isar.close(deleteFromDisk: true);
      await directory.delete(recursive: true);
    });

    Future<void> cacheValues(Map<String, dynamic> values) =>
        isar.writeTxn(() async {
          await isar.cacheActivityFacilityBomValues.put(
            CacheActivityFacilityBomValues()
              ..activityFacilityId = 'activity'
              ..userType = 'SUPERVISOR'
              ..entryKey = 'activity::SUPERVISOR'
              ..dataJson = jsonEncode(values),
          );
        });

    Future<Map<String, dynamic>?> localValues() =>
        BomRepository().getProjectBomKV(
          isar: isar,
          activityFacilityId: 'activity',
          userType: 'SUPERVISOR',
        );

    Future<Set<String>> refresh(Map<String, dynamic>? server) =>
        _FakeServerBomRepository(server).refreshApplicabilityFromServer(
          isar: isar,
          activityFacilityId: 'activity',
          userType: 'SUPERVISOR',
        );

    test(
      'Yes to No: hides the section and keeps what the user entered',
      () async {
        await cacheValues({
          bomRmsApplicableKey: 'Yes',
          'rms_serial_number': 'user value',
        });

        final changed = await refresh({
          bomRmsApplicableKey: 'No',
          'rms_serial_number': 'server value',
        });

        expect(changed, {bomRmsApplicableKey});
        expect(await localValues(), {
          bomRmsApplicableKey: 'No',
          'rms_serial_number': 'user value',
        });
      },
    );

    test(
      'No to Yes: shows the section and fills only fields still missing',
      () async {
        await cacheValues({
          imagesRmsApplicableKey: 'No',
          bomRmsApplicableKey: 'No',
          'rms_serial_number': 'user value',
        });

        final changed = await refresh({
          imagesRmsApplicableKey: 'No',
          bomRmsApplicableKey: 'Yes',
          'rms_serial_number': 'server value',
          'rms_sim_number': 'server value',
        });

        expect(changed, {bomRmsApplicableKey});
        expect(await localValues(), {
          imagesRmsApplicableKey: 'No',
          bomRmsApplicableKey: 'Yes',
          'rms_serial_number': 'user value',
          'rms_sim_number': 'server value',
        });
      },
    );

    test('a toggle removed on the server reads as Yes again', () async {
      await cacheValues({bomRmsApplicableKey: 'No', 'a': 'user'});

      final changed = await refresh({'a': 'server'});

      expect(changed, {bomRmsApplicableKey});
      final values = await localValues();
      expect(isApplicable(values, bomRmsApplicableKey), isTrue);
      expect(values!['a'], 'user');
    });

    test('nothing changed: reports nothing and leaves values alone', () async {
      await cacheValues({bomRmsApplicableKey: 'No', 'a': 'user'});

      final changed = await refresh({bomRmsApplicableKey: 'No', 'a': 'x'});

      expect(changed, isEmpty);
      expect(await localValues(), {bomRmsApplicableKey: 'No', 'a': 'user'});
    });

    test('no server BOM: nothing to do', () async {
      await cacheValues({bomRmsApplicableKey: 'No'});

      expect(await refresh(null), isEmpty);
      expect(await localValues(), {bomRmsApplicableKey: 'No'});
    });

    test(
      'background check reports a change without touching the device',
      () async {
        await cacheValues({bomRmsApplicableKey: 'Yes', 'a': 'user'});
        final repository = _FakeServerBomRepository({
          bomRmsApplicableKey: 'No',
          'a': 'x',
        });

        final changed = await repository.applicabilityChangedOnServer(
          isar: isar,
          activityFacilityId: 'activity',
          userType: 'SUPERVISOR',
        );

        expect(changed, {bomRmsApplicableKey});
        expect(await localValues(), {bomRmsApplicableKey: 'Yes', 'a': 'user'});

        // Opening the report brings the device up to date; the next check
        // passes.
        await repository.refreshApplicabilityFromServer(
          isar: isar,
          activityFacilityId: 'activity',
          userType: 'SUPERVISOR',
        );
        expect(
          await repository.applicabilityChangedOnServer(
            isar: isar,
            activityFacilityId: 'activity',
            userType: 'SUPERVISOR',
          ),
          isEmpty,
        );
      },
    );

    test(
      'background check: blank and missing toggles both count as Yes',
      () async {
        await cacheValues({bomRmsApplicableKey: ''});

        final changed = await _FakeServerBomRepository({
          'a': 'x',
        }).applicabilityChangedOnServer(
          isar: isar,
          activityFacilityId: 'activity',
          userType: 'SUPERVISOR',
        );

        expect(changed, isEmpty);
      },
    );

    test(
      'keeps the activity-facility BOM when nothing was cached yet',
      () async {
        await isar.writeTxn(() async {
          await isar.cacheActivityFacilityWorkflows.put(
            CacheActivityFacilityWorkflow(
              status: 'ASSIGNED',
              activityFacilityId: 'activity',
              activityFacility: ActivityFacility(
                id: 'activity',
                tenantId: 'in',
                additionalDetails:
                    AdditionalDetails()
                      ..bom = {bomRmsApplicableKey: 'Yes', 'a': 'prefilled'},
              ),
            ),
          );
        });

        final changed = await refresh({bomRmsApplicableKey: 'No'});

        expect(changed, {bomRmsApplicableKey});
        expect(await localValues(), {
          bomRmsApplicableKey: 'No',
          'a': 'prefilled',
        });
      },
    );
  });
}
