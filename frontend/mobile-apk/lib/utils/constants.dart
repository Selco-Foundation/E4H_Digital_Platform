import 'package:flutter/material.dart';
import 'package:isar_community/isar.dart';
import 'package:path_provider/path_provider.dart';

import '../data/nosql/cache_activity_facility_asset.dart';
import '../data/nosql/cache_assessment_draft.dart';
import '../data/nosql/cache_assessment_queue.dart';
import '../data/nosql/cache_activity_facility_bom_values.dart';
import '../data/nosql/cache_activity_facility_workflow.dart';
import '../data/nosql/cache_add_new_asset.dart';
import '../data/nosql/cache_amc_doc.dart';
import '../data/nosql/cache_amc_failed_scheduled_visit.dart';
import '../data/nosql/cache_amc_media_upload.dart';
import '../data/nosql/cache_asset_count.dart';
import '../data/nosql/cache_asset_detail.dart';
import '../data/nosql/cache_asset_handover_document.dart';
import '../data/nosql/cache_warranty_card.dart';
import '../data/nosql/cache_bom_doc.dart';
import '../data/nosql/cache_completion_report.dart';
import '../data/nosql/cache_invoice.dart';
import '../data/nosql/cache_installation_completion_certificate.dart';
import '../data/nosql/cache_installation_image.dart';
import '../data/nosql/cache_operation_checkpoint.dart';
import '../data/nosql/cache_media_upload.dart';
import '../data/nosql/cache_prefilled_activity_facility.dart';
import '../data/nosql/cache_prefilled_scheduled_visit.dart';
import '../data/nosql/cache_schedule_visit_form_values.dart';
import '../data/nosql/cache_scheduled_visit.dart';
import '../data/nosql/cache_specification.dart';
import '../data/nosql/cache_submission_job.dart';
import '../data/nosql/cache_sync_record.dart';
import '../data/nosql/cache_unsubmitted_activity_facility.dart';
import '../data/nosql/localization.dart';

final scaffoldMessengerKey = GlobalKey<ScaffoldMessengerState>();

class Constants {
  late Future<Isar> _isar;
  late String _version;
  static final Constants _instance = Constants._();

  Constants._() {
    _isar = openIsar();
  }
  factory Constants() {
    return _instance;
  }

  Future<Isar> get isar {
    return _isar;
  }

  String get version {
    return _version;
  }

  Future<Isar> openIsar() async {
    if (Isar.instanceNames.isEmpty) {
      final directory = await getApplicationDocumentsDirectory();

      return await Isar.open(
        [
          LocalizationWrapperSchema,
          CacheAssessmentDraftSchema,
          CacheAssessmentQueueSchema,
          CacheActivityFacilityAssetSchema,
          CacheAssetCountSchema,
          CacheSpecificationSchema,
          CacheAssetDetailSchema,
          CacheAddNewAssetSchema,
          CacheMediaUploadSchema,
          CacheAssetHandoverDocumentSchema,
          CacheWarrantyCardSchema,
          CacheActivityFacilityWorkflowSchema,
          CacheUnsubmittedActivityFacilitySchema,
          CacheSyncRecordSchema,
          CacheCompletionReportSchema,
          CacheInvoiceSchema,
          CacheInstallationCompletionCertificateSchema,
          CacheInstallationImageSchema,
          CacheBomDocSchema,
          CachePrefilledActivityFacilitySchema,
          CacheActivityFacilityBomValuesSchema,
          CacheSubmissionJobSchema,
          CacheOperationCheckpointSchema,
          CacheScheduledVisitSchema,
          CacheAmcFailedScheduledVisitSchema,
          CacheAmcDocSchema,
          CacheAmcMediaUploadSchema,
          CacheScheduleVisitFormValuesSchema,
          CachePrefilledScheduledVisitSchema,
        ],
        name: 'E4H',
        inspector: true,
        directory: directory.path,
      );
    } else {
      return await Future.value(Isar.getInstance());
    }
  }

  static const String localizationApiPath = 'localization/messages/v1/_search';
}

class RequestInfoData {
  static const String apiId = 'project-api';
  static const String ver = '.01';
  static num ts = DateTime.now().millisecondsSinceEpoch;
  static const did = "1";
  static const key = "1";
  static String? authToken;
  static String msgId = "${DateTime.now().millisecondsSinceEpoch}|en_IN";
}
