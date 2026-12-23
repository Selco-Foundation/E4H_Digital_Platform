import 'package:isar_community/isar.dart';

import '../data/nosql/cache_add_new_asset.dart';
import '../data/nosql/cache_asset_count.dart';

class AssetSubmissionEligibilityRepository {
  static const assetTypes = ['inverter', 'battery', 'panel'];
  final Isar isar;

  AssetSubmissionEligibilityRepository(this.isar);

  /// On-Grid systems (AC_ON_GRID_SINGLE_PHASE / AC_ON_GRID_THREE_PHASE) have
  /// no battery.
  static bool isOnGridSystem(String? systemCode) =>
      (systemCode ?? '').trim().toUpperCase().startsWith('AC_ON_GRID');

  /// The asset types a regular site of [systemCode] must fill.
  static List<String> requiredAssetTypes(String? systemCode) =>
      isOnGridSystem(systemCode)
          ? const ['inverter', 'panel']
          : assetTypes;

  /// Regular sites require a positive count and a saved asset for every type
  /// their system needs ([requiredAssetTypes]: no battery on On-Grid).
  /// [allowZeroAssets] preserves rectification eligibility: no declared assets
  /// or at least one type with a positive count and a saved asset.
  Future<bool> hasReadyAssets(String activityFacilityId,
      {bool allowZeroAssets = false, String? systemCode}) async {
    if (activityFacilityId.isEmpty) return false;
    final counts = await isar.cacheAssetCounts
        .where()
        .activityFacilityIdEqualTo(activityFacilityId)
        .findAll();
    final types =
        allowZeroAssets ? assetTypes : requiredAssetTypes(systemCode);
    var anyDeclared = false;
    var readyTypes = 0;
    for (final type in types) {
      final entries = counts
          .where((entry) => entry.assetType.trim().toLowerCase() == type)
          .toList()
        ..sort((a, b) {
          final order = (a.updatedAt ?? a.createdAt)
              .compareTo(b.updatedAt ?? b.createdAt);
          return order != 0 ? order : a.id.compareTo(b.id);
        });
      if (entries.isEmpty || entries.last.count <= 0) continue;
      anyDeclared = true;
      final saved = await isar.cacheAddNewAssets
          .where()
          .activityFacilityIdEqualTo(activityFacilityId)
          .filter()
          .assetTypeEqualTo(type)
          .count();
      if (saved > 0) {
        if (allowZeroAssets) return true;
        readyTypes++;
      }
    }
    return allowZeroAssets ? !anyDeclared : readyTypes == types.length;
  }

  Future<Map<String, List<CacheAddNewAsset>>> savedAssetsByType(
      String activityFacilityId) async {
    final result = <String, List<CacheAddNewAsset>>{};
    for (final type in assetTypes) {
      final assets = await isar.cacheAddNewAssets
          .where()
          .activityFacilityIdEqualTo(activityFacilityId)
          .filter()
          .assetTypeEqualTo(type)
          .findAll();
      if (assets.isNotEmpty) result[type] = assets;
    }
    return result;
  }
}
