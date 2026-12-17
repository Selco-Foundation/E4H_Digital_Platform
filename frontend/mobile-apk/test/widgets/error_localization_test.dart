import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:isar_community/isar.dart';

import '../../lib/blocs/localization/app_localization.dart';
import '../../lib/data/nosql/localization.dart';
import '../../lib/utils/error_localization.dart';
import '../support/offline_isar.dart';

class LoadedDelegate extends LocalizationsDelegate<AppLocalizations> {
  const LoadedDelegate(this.cached);
  final AppLocalizations cached;
  @override
  bool isSupported(Locale locale) => true;
  @override
  bool shouldReload(LoadedDelegate old) => true;
  @override
  Future<AppLocalizations> load(Locale locale) async => cached;
}

void main() {
  late Directory directory;
  late Isar isar;
  setUpAll(initializeOfflineIsar);
  setUp(() async {
    directory = await Directory.systemTemp.createTemp('error-localizations-');
    isar = await Isar.open([LocalizationWrapperSchema],
        directory: directory.path,
        name: 'error-localizations',
        inspector: false);
  });
  tearDown(() async {
    await isar.close(deleteFromDisk: true);
    await directory.delete(recursive: true);
  });

  Future<void> cacheMessage(String message) async {
    await isar.writeTxn(() async {
      await isar.localizationWrappers.clear();
      await isar.localizationWrappers.put(LocalizationWrapper()
        ..locale = 'en_IN'
        ..localization = [
          Localization()
            ..code = ErrorKeys.reportConnectionInterrupted
            ..message = message
            ..module = 'rainmaker-common'
            ..locale = 'en_IN'
        ]);
    });
  }

  test(
      'cache works after reopen; backend refresh changes copy; missing keys remain keys',
      () async {
    await cacheMessage('Cached backend copy');
    await isar.close();
    isar = await Isar.open([LocalizationWrapperSchema],
        directory: directory.path,
        name: 'error-localizations',
        inspector: false);
    final localizations = AppLocalizations(const Locale('en', 'IN'), isar);
    expect(await localizations.load(), isTrue);
    expect(localizations.translate(ErrorKeys.reportConnectionInterrupted),
        'Cached backend copy');
    expect(localizations.translate(ErrorKeys.reportSave), ErrorKeys.reportSave);
    await cacheMessage('Updated backend copy');
    await localizations.load();
    expect(localizations.translate(ErrorKeys.reportConnectionInterrupted),
        'Updated backend copy');
  });
}
