import 'dart:async';
import 'dart:io';

import 'package:flutter_background_service_platform_interface/flutter_background_service_platform_interface.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:isar_community/isar.dart';

import '../../lib/blocs/asset_submission/asset_submission.dart';
import '../../lib/data/nosql/cache_operation_checkpoint.dart';
import '../../lib/data/nosql/cache_submission_job.dart';
import '../../lib/repositories/operation_progress_repo.dart';
import '../../lib/utils/operation_progress.dart';
import '../support/offline_isar.dart';

/// Stands in for the Android background service: running, every command
/// accepted, nothing ever sent back.
class _FakeService extends FlutterBackgroundServicePlatform {
  final invoked = <String>[];
  @override
  Future<bool> configure({
    required IosConfiguration iosConfiguration,
    required AndroidConfiguration androidConfiguration,
  }) async => true;
  @override
  Future<bool> start() async => true;
  @override
  Future<bool> isServiceRunning() async => true;
  @override
  void invoke(String method, [Map<String, dynamic>? args]) =>
      invoked.add(method);
  @override
  Stream<Map<String, dynamic>?> on(String method) => const Stream.empty();
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  late Directory dir;
  late Isar isar;

  setUpAll(initializeOfflineIsar);
  setUp(() async {
    FlutterBackgroundServicePlatform.instance = _FakeService();
    dir = await Directory.systemTemp.createTemp('stale_job');
    isar = await Isar.open(
      [CacheSubmissionJobSchema, CacheOperationCheckpointSchema],
      directory: dir.path,
      name: 'stale_${DateTime.now().microsecondsSinceEpoch}',
    );
  });
  tearDown(() async {
    await isar.close(deleteFromDisk: true);
    await dir.delete(recursive: true);
  });

  test(
    'a report whose last try failed (offline) does not show "not sent" when it is sent again',
    () async {
      // The offline try: the job is left as failed on the phone.
      await OperationProgressRepository(isar).upsertJob(
        activityFacilityId: 'af1',
        operationType: OperationTypes.submit,
        status: OperationStatuses.failed,
        stageKey: 'preparing_submission',
        completedSteps: 1,
        totalSteps: submitStages.length,
        errorMessage: 'Poor internet connection',
      );

      final bloc = AssetSubmissionBloc(isar);
      final states = <AssetSubmissionState>[];
      final sub = bloc.stream.listen(states.add);

      // The send page watches the report when it opens: the old failure shows.
      bloc.add(const AssetSubmissionEvent.watch('af1'));
      await Future<void>.delayed(const Duration(milliseconds: 200));
      expect(
        states.last.maybeWhen(failure: (_) => true, orElse: () => false),
        isTrue,
      );

      // Back online: Submit Now / Submit Report.
      states.clear();
      bloc.add(
        const AssetSubmissionEvent.submitAll(
          activityFacilityId: 'af1',
          facilityId: 'f1',
          userType: 'FIELD_STAFF',
        ),
      );
      await Future<void>.delayed(const Duration(milliseconds: 500));

      expect(states, isNotEmpty);
      expect(
        states.first.maybeWhen(inProgress: (_) => true, orElse: () => false),
        isTrue,
        reason: 'the sending screen starts at once',
      );
      expect(
        states.any(
          (s) => s.maybeWhen(failure: (_) => true, orElse: () => false),
        ),
        isFalse,
        reason: 'the old failed try must not come back as this send\'s result',
      );

      await sub.cancel();
      await bloc.close();
    },
  );
}
