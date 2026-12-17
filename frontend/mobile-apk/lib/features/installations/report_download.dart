import 'package:dio/dio.dart';
import 'package:flutter/services.dart';
import 'package:isar_community/isar.dart';
import 'package:permission_handler/permission_handler.dart';

import '../../data/remote_client.dart';
import '../../model/activity_facility/activity_facility.dart';
import '../../model/activity_facility_workflow/activity_facility_workflow.dart';
import '../../repositories/activity_facility_repo.dart';
import '../../utils/envConfig.dart';
import '../../utils/utils.dart';

/// Approved installation report PDF (the BOM report the server generates).
const kReportPdfType = 'INSTALLATION_REPORT_BOM';

/// Saved under Downloads/E4H on the phone.
const kDownloadFolder = 'E4H';

/// The server caps one download at this many reports.
const kMaxDownloadReports = 500;

const _tools = MethodChannel('org.e4h.asset/image_tools');

/// Filestore id of an approved report's PDF, or null if it is not made yet.
String? reportPdfId(ActivityFacilityWorkflow wf) {
  for (final d in wf.workflow?.documents ?? const []) {
    final id = d.fileStore?.trim() ?? '';
    if ((d.documentType ?? '').toUpperCase() == kReportPdfType && id.isNotEmpty) return id;
  }
  return null;
}

/// "PHC Kunigal_1a2b3c4d.pdf": readable, and unique per installation.
String reportFileName(String facilityName, String activityFacilityId) {
  final name = facilityName.replaceAll(RegExp(r'[\\/:*?"<>|\n\r\t]+'), ' ').replaceAll(RegExp(r'\s+'), ' ').trim();
  final id = activityFacilityId.length > 8 ? activityFacilityId.substring(0, 8) : activityFacilityId;
  return '${name.isEmpty ? 'Installation report' : name}_$id.pdf';
}

/// Fetches a report PDF from filestore and saves it into Downloads/E4H.
/// Returns the file on the phone (for opening) and where it was saved.
Future<({String path, String savedAs})> saveReportPdf(String fileStoreId, String fileName) async {
  final file = await getCachedFile(fileStoreId);
  if (file == null) throw StateError('download failed');
  Future<String> save() async =>
      await _tools.invokeMethod<String>('saveToDownloads', {
        'path': file.path,
        'name': fileName,
        'mime': 'application/pdf',
        'folder': kDownloadFolder,
      }) ??
      '';
  try {
    return (path: file.path, savedAs: await save());
  } on PlatformException catch (e) {
    // Android 9 and older write to Downloads directly: ask once, then retry.
    if (e.code != 'PERMISSION') rethrow;
    if (!(await Permission.storage.request()).isGranted) rethrow;
    return (path: file.path, savedAs: await save());
  }
}

/// Download Reports choices: "approved in" range, projects, districts.
class DownloadCriteria {
  const DownloadCriteria({this.from, this.to, this.projectIds = const {}, this.districtCodes = const {}});

  final DateTime? from;
  final DateTime? to;
  final Set<String> projectIds;
  final Set<String> districtCodes;

  Map<String, dynamic> toJson() => {
    'criteria': {
      if (from != null) 'approvedFrom': from!.millisecondsSinceEpoch,
      if (to != null) 'approvedTo': to!.millisecondsSinceEpoch,
      'projectIds': projectIds.toList(),
      'districtCodes': districtCodes.toList(),
    },
  };
}

/// One report the server listed for download.
class DownloadableReport {
  const DownloadableReport({required this.activityFacilityId, required this.facilityName, required this.fileStoreId});

  factory DownloadableReport.fromJson(Map<String, dynamic> j) => DownloadableReport(
    activityFacilityId: j['activityFacilityId']?.toString() ?? '',
    facilityName: j['facilityName']?.toString() ?? '',
    fileStoreId: j['filestoreId']?.toString() ?? '',
  );

  final String activityFacilityId;
  final String facilityName;
  final String fileStoreId;
}

class DownloadList {
  const DownloadList({required this.reports, required this.missing, required this.truncated});

  final List<DownloadableReport> reports;

  /// Approved installations whose PDF is not made yet.
  final int missing;

  /// More than [kMaxDownloadReports] matched.
  final bool truncated;
}

int _int(Object? v) => v is num ? v.toInt() : int.tryParse('$v') ?? 0;

Future<Map<String, dynamic>> _post(Dio? client, String path, DownloadCriteria c) async {
  final dio = client ?? DioClient().dio;
  final r = await dio.post(path, queryParameters: {'tenantId': envConfig.variables.tenantId}, data: c.toJson());
  return Map<String, dynamic>.from(r.data as Map);
}

/// "Download N reports": approved reports matching [c] (the user's own).
Future<int> countReports(DownloadCriteria c, {Dio? client}) async =>
    _int((await _post(client, 'activity/v1/activities/installation-report/_count', c))['count']);

Future<DownloadList> listReports(DownloadCriteria c, {Dio? client}) async {
  final j = await _post(client, 'activity/v1/activities/installation-report/_download', c);
  return DownloadList(
    reports: [
      for (final r in (j['reports'] as List?) ?? const [])
        if (r is Map) DownloadableReport.fromJson(Map<String, dynamic>.from(r)),
    ].where((r) => r.fileStoreId.isNotEmpty).toList(),
    missing: _int(j['missingReportCount']),
    truncated: j['truncated'] == true,
  );
}

/// A project or district the user can pick.
class DownloadOption {
  const DownloadOption(this.id, this.label);

  final String id;
  final String label;
}

/// District boundary code ("India_Karnataka_Tumkur") of a facility code that
/// may go down to the block.
String? districtCode(String? boundaryCode) {
  final parts = (boundaryCode ?? '').split('_').where((e) => e.trim().isNotEmpty).toList();
  if (parts.length < 3) return null;
  return parts.take(3).join('_');
}

/// Projects and districts of the user's approved reports, for the choices.
/// There is no filter-options API, so they come from the approved list
/// (up to [kMaxDownloadReports], the download cap). [cachedOnly] reads only
/// the approved cards saved on the phone: instant, shown while the server
/// list (about 130 KB a record) is still loading.
Future<({List<DownloadOption> projects, List<DownloadOption> districts})> downloadOptions(
  Isar isar,
  List<String> approvedStatuses, {
  bool cachedOnly = false,
}) async {
  final projects = <String, String>{};
  final districts = <String, String>{};
  void collect(Iterable<ActivityFacilityWorkflow> items) {
    for (final wf in items) {
      final p = wf.activityFacility.fieldPlan?.project;
      if (p?.id case final id? when id.isNotEmpty) projects[id] = p?.name ?? wf.activityFacility.fieldPlan?.name ?? id;
      final f = wf.activityFacility.facility;
      if (districtCode(f?.boundaryCode) case final code?) {
        final name = parseBoundaryCodeLocality(f?.boundaryCode).district;
        districts[code] = name.isNotEmpty ? name : (f?.address?.district ?? code);
      }
    }
  }

  if (cachedOnly) {
    collect(
      (await ActivityFacilityRepository(isar).cachedByWorkflow(workflowStatuses: approvedStatuses)).take(kMaxDownloadReports),
    );
  } else {
    final body = ActivityFacilitySearchModel(tenantId: envConfig.variables.tenantId);
    var offset = 0;
    const page = 100;
    while (offset < kMaxDownloadReports) {
      final r = await ActivityFacilityRepository(isar).fetchByWorkflowPaginated(
        body: body,
        workflowStatuses: approvedStatuses,
        limit: page,
        offset: offset,
      );
      collect(r.items);
      offset += r.items.length;
      if (r.items.length < page || offset >= r.totalCount) break;
    }
  }
  List<DownloadOption> sorted(Map<String, String> m) =>
      [for (final e in m.entries) DownloadOption(e.key, e.value)]
        ..sort((a, b) => a.label.toLowerCase().compareTo(b.label.toLowerCase()));
  return (projects: sorted(projects), districts: sorted(districts));
}
