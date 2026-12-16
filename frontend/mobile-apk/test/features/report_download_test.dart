import 'dart:convert';

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:selco/features/installations/report_download.dart';
import 'package:selco/model/activity_facility/activity_facility.dart';
import 'package:selco/model/activity_facility_workflow/activity_facility_workflow.dart';
import 'package:selco/model/document/document.dart';
import 'package:selco/model/workflow/workflow.dart';
import 'package:selco/utils/envConfig.dart';

/// Answers every call with [reply] and keeps the request it got.
class _Adapter implements HttpClientAdapter {
  _Adapter(this.reply);

  final Map<String, dynamic> reply;
  RequestOptions? last;

  @override
  Future<ResponseBody> fetch(RequestOptions options, Stream<List<int>>? requestStream, Future<void>? cancelFuture) async {
    last = options;
    return ResponseBody.fromString(jsonEncode(reply), 200, headers: {
      Headers.contentTypeHeader: [Headers.jsonContentType],
    });
  }

  @override
  void close({bool force = false}) {}
}

Dio _dio(_Adapter a) => Dio(BaseOptions(baseUrl: 'https://example.test/'))..httpClientAdapter = a;

void main() {
  setUpAll(() async => envConfig.initialize());

  test('file names are readable, safe and unique per installation', () {
    expect(reportFileName('PHC Kunigal', '1a2b3c4d-5555-6666'), 'PHC Kunigal_1a2b3c4d.pdf');
    expect(reportFileName('A/B: "School"\n', 'abc'), 'A B School_abc.pdf');
    expect(reportFileName('  ', 'abc'), 'Installation report_abc.pdf');
  });

  test('district code is the first three parts of a facility boundary code', () {
    expect(districtCode('India_Karnataka_Tumkur_Kunigal'), 'India_Karnataka_Tumkur');
    expect(districtCode('India_Karnataka_Tumkur'), 'India_Karnataka_Tumkur');
    expect(districtCode('India_Karnataka'), isNull);
    expect(districtCode(null), isNull);
  });

  test('the approved report PDF is the INSTALLATION_REPORT_BOM document', () {
    ActivityFacilityWorkflow wf(List<Document> docs) =>
        ActivityFacilityWorkflow(activityFacility: ActivityFacility(id: 'af1'), workflow: Workflow(documents: docs));
    expect(
      reportPdfId(wf([
        Document(documentType: 'INSTALLATION_REPORT', fileStore: 'x'),
        Document(documentType: 'INSTALLATION_REPORT_BOM', fileStore: 'pdf-1'),
      ])),
      'pdf-1',
    );
    expect(reportPdfId(wf([Document(documentType: 'INSTALLATION_REPORT_BOM', fileStore: '')])), isNull);
    expect(reportPdfId(wf(const [])), isNull);
  });

  test('count sends the criteria and reads the number', () async {
    final a = _Adapter({'count': 12});
    final c = DownloadCriteria(
      from: DateTime.fromMillisecondsSinceEpoch(1000),
      to: DateTime.fromMillisecondsSinceEpoch(2000),
      projectIds: {'p1'},
      districtCodes: {'India_Karnataka_Tumkur'},
    );
    expect(await countReports(c, client: _dio(a)), 12);
    expect(a.last!.path, 'activity/v1/activities/installation-report/_count');
    expect(a.last!.data, {
      'criteria': {
        'approvedFrom': 1000,
        'approvedTo': 2000,
        'projectIds': ['p1'],
        'districtCodes': ['India_Karnataka_Tumkur'],
      },
    });
  });

  test('download list keeps reports with a PDF and reads missing / truncated', () async {
    final a = _Adapter({
      'reports': [
        {'activityFacilityId': 'af1', 'facilityName': 'PHC Kunigal', 'filestoreId': 'f1'},
        {'activityFacilityId': 'af2', 'facilityName': 'School', 'filestoreId': ''},
      ],
      'missingReportCount': 3,
      'truncated': true,
    });
    final l = await listReports(const DownloadCriteria(), client: _dio(a));
    expect(l.reports.map((r) => r.fileStoreId), ['f1']);
    expect(l.missing, 3);
    expect(l.truncated, isTrue);
    expect(a.last!.path, 'activity/v1/activities/installation-report/_download');
  });
}
