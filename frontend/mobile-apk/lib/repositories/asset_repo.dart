import 'dart:io';

import 'package:dio/dio.dart';
import 'package:http_parser/http_parser.dart';
import 'package:isar_community/isar.dart';
import 'package:mime/mime.dart';

import '../data/nosql/cache_add_new_asset.dart';
import '../data/nosql/cache_asset_count.dart';
import '../data/nosql/cache_asset_detail.dart';
import '../data/nosql/cache_asset_handover_document.dart';
import '../data/nosql/cache_installation_completion_certificate.dart';
import '../data/nosql/cache_installation_image.dart';
import '../data/nosql/cache_media_upload.dart';
import '../data/nosql/cache_warranty_card.dart';
import '../data/nosql/cache_specification.dart';
import '../data/remote_client.dart';
import '../model/activity_facility_workflow/activity_facility_workflow.dart';
import '../model/asset/asset.dart';
import '../model/document/document.dart';
import '../model/transaction/transaction.dart';
import '../utils/app_logger.dart';
import '../utils/envConfig.dart';
import '../utils/utils.dart';
import 'activity_facility_repo.dart';
import 'workflow_status_cache.dart';
import '../utils/error_localization.dart';

class FileStoreResponse {
  final String fileStoreId;
  FileStoreResponse({required this.fileStoreId});

  factory FileStoreResponse.fromJson(Map<String, dynamic> json) {
    final files = json['files'] as List<dynamic>?;
    if (files == null || files.isEmpty) {
      throw Exception("Filestore returned no files array.");
    }

    final first = files.first as Map<String, dynamic>;
    return FileStoreResponse(fileStoreId: first['fileStoreId'] as String);
  }
}

class AssetRepository {
  AssetRepository() {
    _dio.options.baseUrl = envConfig.variables.baseUrl;
  }

  final Dio _dio = DioClient().dio;

  Future<String> uploadFile(File file) async {
    String fileName = file.path.split(Platform.pathSeparator).last;
    String? mimeType = lookupMimeType(fileName);

    if (mimeType == null) {
      try {
        final bytes = await file.readAsBytes();
        mimeType = lookupMimeType('', headerBytes: bytes);
      } catch (e) {
        AppLogger.instance.info("Error reading file for MIME type: $e");
      }
    }

    if (!fileName.contains('.')) {
      final ext = getExtensionFromMime(mimeType ?? 'application/octet-stream');
      fileName = '$fileName.$ext';
    }

    final formData = FormData.fromMap({
      "file": await MultipartFile.fromFile(
        file.path,
        filename: fileName,
        contentType: mimeType != null ? MediaType.parse(mimeType) : null,
      ),
      "tenantId": envConfig.variables.tenantId,
      "module": "Incident",
    });

    try {
      final response = await _dio.post("/filestore/v1/files", data: formData);
      if (response.statusCode == 200 || response.statusCode == 201) {
        return FileStoreResponse.fromJson(response.data).fileStoreId;
      } else {
        throw Exception(
            "Filestore responded with status ${response.statusCode}");
      }
    } on DioError catch (e) {
      throw DioErrorParser.parse(e);
    }
  }

  Future<Asset> createOrUpdateAsset({
    required Asset asset,
    required Isar isar,
    required int cacheEntryId,
  }) async {
    final isCreate = asset.assetId == null || asset.assetId!.isEmpty;
    final endpoint = isCreate ? '_create' : '_update?assetID=${asset.assetId}';

    final payload = {
      'assetDetail': {
        'Asset': asset.toJson(),
      },
    };

    try {
      final response =
          await _dio.post('/asset-registry/v1/asset/$endpoint', data: payload);

      if (response.statusCode != 200 && response.statusCode != 201) {
        throw Exception(
          '${isCreate ? 'Create' : 'Update'} Asset responded with status '
          '${response.statusCode}',
        );
      }
      final data = response.data as Map<String, dynamic>;
      final assetJson = data['asset'] ?? data['Asset'];
      if (assetJson == null) {
        throw Exception('Asset data missing in response');
      }

      final updatedAsset = Asset.fromJson(
        Map<String, dynamic>.from(assetJson as Map),
      );

      AppLogger.instance.info("updated AssetId ${updatedAsset.assetId}");

      if ((updatedAsset.assetId ?? '').isNotEmpty) {
        await _writeBackAssetIdToCacheEntry(
          isar: isar,
          cacheEntryId: cacheEntryId,
          assetId: updatedAsset.assetId!,
        );
      }

      return updatedAsset;
    } on DioError catch (e) {
      final code = _errorCodeFromDio(e);
      final isDuplicate = code == 'ERR_ASSET_DUPLICATE_VALIDATION';
      if (isCreate && isDuplicate) {
        AppLogger.instance.info(
            "Fetching Duplicate isCreate: $isCreate isDuplicate: $isDuplicate");

        final remote = await _fetchAssetBySerialAndBrand(
          activityFacilityId: asset.activityFacilityID ?? '',
          serialNumber: asset.serialNumber ?? '',
          brandId: asset.brandID ?? '',
        );

        final remoteAssetId =
            (remote?['assetId'] ?? remote?['assetID'] ?? '').toString();

        if (remoteAssetId.isNotEmpty) {
          await _writeBackAssetIdToCacheEntry(
            isar: isar,
            cacheEntryId: cacheEntryId,
            assetId: remoteAssetId,
          );

          final retryAssetMap = Map<String, dynamic>.from(asset.toJson());
          retryAssetMap['assetId'] = remoteAssetId;
          final updatePayload = {
            'assetDetail': {
              'Asset': retryAssetMap,
            },
          };

          final updateResp = await _dio.post(
            '/asset-registry/v1/asset/_update?assetID=$remoteAssetId',
            data: updatePayload,
          );
          if (updateResp.statusCode == 200 || updateResp.statusCode == 201) {
            final m = updateResp.data as Map<String, dynamic>;
            final aj = m['asset'] ?? m['Asset'];
            final updated =
                Asset.fromJson(Map<String, dynamic>.from(aj as Map));
            if ((updated.assetId ?? '').isNotEmpty) {
              await _writeBackAssetIdToCacheEntry(
                isar: isar,
                cacheEntryId: cacheEntryId,
                assetId: updated.assetId!,
              );
            }
            return updated;
          }
        }
      }
      AppLogger.instance.info("error message in duplicate ${e.message}");
      throw DioErrorParser.parse(e);
    }
  }

  Future<void> syncRemoteToLocal(
      {required ActivityFacilityWorkflow activityFacility,
      required String activityFacilityId,
      required String userType,
      required Isar isar}) async {
    try {
      final draft = await PrefilledActivityFacilityRepository(isar).exists(
        activityFacilityId: activityFacilityId,
        userType: userType,
      );
      if (draft) return;

      final tenantId = envConfig.variables.tenantId;
      final resp = await _dio.post(
        '/asset-registry/v1/asset/_search?tenantId=$tenantId&limit=1000',
        data: {
          'criteria': {
            'tenantId': tenantId,
            'activityFacilityID': activityFacilityId
          }
        },
      );
      if (resp.statusCode != 200 && resp.statusCode != 201) {
        throw Exception(ErrorKeys.assetsLoad);
      }
      final List<dynamic> rawList = resp.data as List<dynamic>;

      final assets = rawList
          .cast<Map<String, dynamic>>()
          .map((m) => Asset.fromJson(m))
          .toList();

      final byType = <String, List<Asset>>{};
      for (var asset in assets) {
        final type = asset.assetTypeID?.toLowerCase() ?? 'unknown';
        byType.putIfAbsent(type, () => []).add(asset);
      }

      await isar.writeTxn(() async {
        await isar.cacheAddNewAssets
            .where()
            .activityFacilityIdEqualTo(activityFacilityId)
            .deleteAll();

        for (var entry in byType.entries) {
          final type = entry.key;
          final list = entry.value;

          final countValue = list.length;
          var countEntry = await isar.cacheAssetCounts
              .where()
              .activityFacilityIdEqualTo(activityFacilityId)
              .filter()
              .assetTypeEqualTo(type)
              .findFirst();
          if (countEntry != null) {
            countEntry
              ..count = countValue
              ..updatedAt = DateTime.now();
            await isar.cacheAssetCounts.put(countEntry);
          } else {
            await isar.cacheAssetCounts.put(
              CacheAssetCount(
                activityFacilityId: activityFacilityId,
                assetType: type,
                count: countValue,
              ),
            );
          }

          final first = list.first;
          final det = first.assetDetails!;
          final spec = CacheSpecification(
            activityFacilityId: activityFacilityId,
            assetType: type,
            totalCapacity: det.totalCapacity ?? 0,
            totalCapacityUnit:
                det.totalCapacityUnit ?? det.totalCapacityUOM ?? '',
            system: first.system ?? '',
          );
          var specEntry = await isar.cacheSpecifications
              .where()
              .activityFacilityIdEqualTo(activityFacilityId)
              .filter()
              .assetTypeEqualTo(type)
              .findFirst();
          if (specEntry != null) {
            specEntry
              ..system = spec.system
              ..totalCapacity = spec.totalCapacity
              ..totalCapacityUnit = spec.totalCapacityUnit
              ..updatedAt = DateTime.now();
            await isar.cacheSpecifications.put(specEntry);
          } else {
            await isar.cacheSpecifications.put(spec);
          }

          final detail = CacheAssetDetail(
              activityFacilityId: activityFacilityId,
              assetType: type,
              brand: first.brandID ?? '',
              model: first.modelNumber ?? '',
              warranty: first.warrantyDuration?.toString(),
              warrantyStartDate: first.warrantyStartDate?.toString());
          var detailEntry = await isar.cacheAssetDetails
              .where()
              .activityFacilityIdEqualTo(activityFacilityId)
              .filter()
              .assetTypeEqualTo(type)
              .findFirst();
          if (detailEntry != null) {
            detailEntry
              ..brand = detail.brand
              ..model = detail.model
              ..warranty = detail.warranty
              ..warrantyStartDate = detail.warrantyStartDate
              ..updatedAt = DateTime.now();
            await isar.cacheAssetDetails.put(detailEntry);
          } else {
            await isar.cacheAssetDetails.put(detail);
          }

          for (var asset in list) {
            final serial = asset.serialNumber ?? '';
            for (var doc in asset.documents ?? []) {
              if (doc.documentType == 'ASSET') {
                await isar.cacheAddNewAssets.put(
                  CacheAddNewAsset(
                    assetId: asset.assetId,
                    documentId: doc?.id.toString() ?? '',
                    activityFacilityId: activityFacilityId,
                    assetType: type,
                    itemNumber: asset.assetDetails?.inverterCapacity ?? '',
                    serialNumber: serial,
                    photoPath: doc.fileStore ?? '',
                    latitude: doc.geoLocation?.latitude?.toString() ?? '',
                    longitude: doc.geoLocation?.longitude?.toString() ?? '',
                    capacityUnit: asset.assetDetails?.capacityUnit ?? '',
                    panelCapacity: asset.assetDetails?.panelCapacity ?? '',
                    batteryCapacity: asset.assetDetails?.batteryCapacity ?? '',
                    batteryVoltage:
                        asset.assetDetails?.batteryVoltage?.toString() ?? '',
                    batteryType: asset.assetDetails?.batteryType ?? '',
                    voltageUnit: asset.assetDetails?.voltageUnit ?? '',
                    inverterCapacity:
                        asset.assetDetails?.inverterCapacity ?? '',
                    inverterCapacityUnit:
                        asset.assetDetails?.inverterCapacityUnit ?? '',
                  ),
                );
              }
            }
          }

          final oldMedia = await isar.cacheMediaUploads
              .where()
              .activityFacilityIdEqualTo(activityFacilityId)
              .filter()
              .assetTypeEqualTo(type)
              .findAll();
          for (var m in oldMedia) {
            await isar.cacheMediaUploads.delete(m.id);
          }
        }

        final oldInstallationImages = await isar.cacheInstallationImages
            .where()
            .activityFacilityIdEqualTo(activityFacilityId)
            .findAll();
        for (var document in oldInstallationImages) {
          await isar.cacheInstallationImages.delete(document.id);
        }
        final oldInstallationCompletionCertificates = await isar
            .cacheInstallationCompletionCertificates
            .where()
            .activityFacilityIdEqualTo(activityFacilityId)
            .findAll();
        for (var document in oldInstallationCompletionCertificates) {
          await isar.cacheInstallationCompletionCertificates
              .delete(document.id);
        }
        final oldAssetHandoverDocuments = await isar.cacheAssetHandoverDocuments
            .where()
            .activityFacilityIdEqualTo(activityFacilityId)
            .findAll();
        for (var document in oldAssetHandoverDocuments) {
          await isar.cacheAssetHandoverDocuments.delete(document.id);
        }
        final oldWarrantyCards = await isar.cacheWarrantyCards
            .where()
            .activityFacilityIdEqualTo(activityFacilityId)
            .findAll();
        for (var document in oldWarrantyCards) {
          await isar.cacheWarrantyCards.delete(document.id);
        }

        var installationCompletionCertificateIndex = 0;
        var assetHandoverDocumentIndex = 0;
        var warrantyCardIndex = 0;
        for (var doc in activityFacility.workflow?.documents ?? []) {
          final docType = doc.documentType ?? '';
          if (docType.contains('INSTALLATION_IMAGE')) {
            final parts = docType.split('-');
            if (parts.length != 2) continue;

            final codeFromDoc = parts[1];
            final uidParts = (doc.documentUid ?? '').split('-');
            final orderFromDoc = uidParts.length == 5 ? uidParts[3] : '';
            await isar.cacheInstallationImages.put(CacheInstallationImage(
              activityFacilityId: activityFacilityId,
              userType: userType,
              code: codeFromDoc,
              order: orderFromDoc,
              photoPath: doc.fileStore ?? '',
              latitude: doc.geoLocation?.latitude?.toString() ?? '',
              longitude: doc.geoLocation?.longitude?.toString() ?? '',
            ));
          } else if (docType == 'INSTALLATION_COMPLETION_CERTIFICATE') {
            final fileStore = doc.fileStore ?? '';
            if (fileStore.isEmpty) continue;
            final fileType = certificateFileTypeFromDocument(doc);
            await isar.cacheInstallationCompletionCertificates.put(
              CacheInstallationCompletionCertificate(
                activityFacilityId: activityFacilityId,
                userType: userType,
                entryId: '$activityFacilityId::$fileStore',
                filePath: fileStore,
                fileName: fileStore,
                fileType: fileType,
                latitude: doc.geoLocation?.latitude?.toString() ?? '',
                longitude: doc.geoLocation?.longitude?.toString() ?? '',
                index: installationCompletionCertificateIndex++,
              ),
            );
          } else if (docType == 'ASSET_HANDOVER_DOCUMENT') {
            final fileStore = doc.fileStore ?? '';
            if (fileStore.isEmpty) continue;
            final fileType = assetHandoverDocumentFileTypeFromDocument(doc);
            await isar.cacheAssetHandoverDocuments.put(
              CacheAssetHandoverDocument(
                activityFacilityId: activityFacilityId,
                userType: userType,
                entryId: '$activityFacilityId::$fileStore',
                filePath: fileStore,
                fileName: fileStore,
                fileType: fileType,
                latitude: doc.geoLocation?.latitude?.toString() ?? '',
                longitude: doc.geoLocation?.longitude?.toString() ?? '',
                index: assetHandoverDocumentIndex++,
              ),
            );
          } else if (docType == warrantyCardDocumentType) {
            final fileStore = doc.fileStore ?? '';
            if (fileStore.isEmpty) continue;
            final fileType = warrantyCardFileTypeFromDocument(doc);
            await isar.cacheWarrantyCards.put(
              CacheWarrantyCard(
                activityFacilityId: activityFacilityId,
                userType: userType,
                entryId: '$activityFacilityId::$fileStore',
                filePath: fileStore,
                fileName: fileStore,
                fileType: fileType,
                latitude: doc.geoLocation?.latitude?.toString() ?? '',
                longitude: doc.geoLocation?.longitude?.toString() ?? '',
                index: warrantyCardIndex++,
              ),
            );
          } else if (docType != 'ASSET' &&
              !docType.contains('INSTALLATION_REPORT')) {
            final parts = docType.split('-');
            if (parts.length != 2) continue;

            final assetTypeFromDoc = parts[0];
            final itemTypeFromDoc = parts[1];

            await isar.cacheMediaUploads.put(
              CacheMediaUpload(
                userType: userType,
                activityFacilityId: activityFacilityId,
                assetType: assetTypeFromDoc,
                itemNumber: '',
                itemType: itemTypeFromDoc ?? '',
                filePath: doc.fileStore ?? '',
                latitude: doc.geoLocation?.latitude?.toString() ?? '',
                longitude: doc.geoLocation?.longitude?.toString() ?? '',
              ),
            );
          }
        }
      });
    } on DioError catch (e) {
      AppLogger.instance.info(e.toString());
      throw DioErrorParser.parse(e);
    }
  }

  /// Returns the facility's new workflow status from the reply, or null.
  Future<String?> submitRejection({
    required String activityFacilityId,
    String action = "REJECT",
    List<Document>? documents,
    required List<Transaction> transactions,
  }) async {
    final payload = {
      'activityFacilityId': activityFacilityId,
      'workflow': {
        'action': action,
        if (documents != null) ...{
          'documents': documents.map((d) => d.toJsonForWorkflow()).toList()
        }
      },
      'transactions': transactions.toList()
    };

    try {
      final resp = await _dio.post(
        '/activity/v1/activities/workflow/update',
        data: payload,
        options: Options(
          contentType: Headers.jsonContentType,
          responseType: ResponseType.bytes,
        ),
      );
      if (resp.statusCode != 200 &&
          resp.statusCode != 201 &&
          resp.statusCode != 204) {
        throw Exception(ErrorKeys.assetRejection);
      }
      return workflowStatusFromResponse(resp.data);
    } on DioError catch (dioErr) {
      throw DioErrorParser.parse(dioErr);
    }
  }

  Future<Map<String, dynamic>?> _fetchAssetBySerialAndBrand({
    required String activityFacilityId,
    required String serialNumber,
    required String brandId,
  }) async {
    final sn = serialNumber.trim();
    final brand = brandId.trim();

    if (sn.isEmpty || brand.isEmpty) return null;

    final criteria = <String, dynamic>{
      'tenantId': envConfig.variables.tenantId,
      'activityFacilityID': activityFacilityId,
      'serialNumber': [sn],
      'brandID': [brand],
    };

    final resp = await _dio.post(
      '/asset-registry/v1/asset/_search?tenantId=${envConfig.variables.tenantId}',
      data: {'criteria': criteria},
    );

    if (resp.statusCode == 200 || resp.statusCode == 201) {
      final data = resp.data;

      if (data is List) {
        return data.cast<Map<String, dynamic>?>().firstWhere(
              (m) =>
                  (m?['serialNumber'] ?? '').toString().trim() == sn &&
                  (m?['brandID'] ?? '').toString().trim() == brand,
              orElse: () => null,
            );
      }
    }

    return null;
  }

  String? _errorCodeFromDio(DioException e) {
    try {
      final data = e.response?.data;
      if (data is Map &&
          data['Errors'] is List &&
          (data['Errors'] as List).isNotEmpty) {
        final first = (data['Errors'] as List).first;
        if (first is Map && first['code'] is String)
          return first['code'] as String;
      }
      if (data is List &&
          data.isNotEmpty &&
          data.first is Map &&
          (data.first as Map)['code'] is String) {
        return (data.first as Map)['code'] as String;
      }
    } catch (_) {}
    return null;
  }

  Future<void> _writeBackAssetIdToCacheEntry({
    required Isar isar,
    required int cacheEntryId,
    required String assetId,
  }) async {
    if (assetId.isEmpty) return;

    await isar.writeTxn(() async {
      final existing = await isar.cacheAddNewAssets.get(cacheEntryId);
      if (existing != null) {
        existing.assetId = assetId;
        existing.updatedAt = DateTime.now();
        await isar.cacheAddNewAssets.put(existing);
      }
    });
  }
}
