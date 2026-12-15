import 'package:dio/dio.dart';

import '../../data/api_interceptors.dart';
import '../../data/remote_client.dart';
import '../../utils/envConfig.dart';

/// Reply of activity/v1/activities/_summary: the logged-in user's
/// installations per workflow status, and how many projects they have.
class InstallationSummary {
  const InstallationSummary({required this.statusCounts, this.projectCount});

  factory InstallationSummary.fromJson(Map<String, dynamic> json) => InstallationSummary(
    statusCounts: _counts(json['statusCounts']),
    projectCount: _int(json['projectCount']),
  );

  final Map<String, int> statusCounts;

  /// Absent when the field-planner service did not answer.
  final int? projectCount;

  /// Sum over [statuses]: Home sums the same statuses as each tab lists, so
  /// a card and its tab always agree.
  int sum(List<String> statuses) => statuses.fold(0, (a, s) => a + (statusCounts[s] ?? 0));
}

/// Reply of asset-amc/v1/visit/_summary (AMC tab of Home).
class AmcSummary {
  const AmcSummary({
    this.due,
    this.assigned,
    this.delayed,
    this.pendingApproval,
    this.pendingCode,
    this.rejected,
    this.approved,
  });

  /// Rows that are lists of the old AMC tabs sum `statusCounts` for the
  /// statuses that list shows (as the Installation tab does), so a row and its
  /// list agree. The server's `assigned` also counts DRAFT visits, which no
  /// AMC list shows. Due and Delayed are dates, so they come as sent.
  factory AmcSummary.fromJson(Map<String, dynamic> json) {
    final counts = _counts(json['statusCounts']);
    int? status(String s, String fallbackKey) =>
        counts.isEmpty ? _int(json[fallbackKey]) : (counts[s] ?? 0);
    return AmcSummary(
      due: _int(json['due']),
      assigned: status('SCHEDULED', 'assigned'),
      delayed: _int(json['delayed']),
      pendingApproval: status('PENDING_APPROVAL', 'pendingApproval'),
      pendingCode: status('PENDING_OTP_APPROVAL', 'pendingCode'),
      rejected: status('REJECTED', 'rejected'),
      approved: status('APPROVED', 'approved'),
    );
  }

  final int? due;
  final int? assigned;
  final int? delayed;
  final int? pendingApproval;

  /// Visits waiting for the end user's code (PENDING_OTP_APPROVAL).
  final int? pendingCode;
  final int? rejected;
  final int? approved;
}

/// Thrown instead of calling a summary the server already refused this
/// session, so Home goes straight to its fallback.
class SummaryUnavailable implements Exception {
  const SummaryUnavailable(this.path);
  final String path;
  @override
  String toString() => 'SummaryUnavailable($path)';
}

/// Summary paths the server refused (401/403/404) since the app started. A
/// refusal means the API is not open for this user or not deployed; asking
/// again on every Home visit only adds a slow failed call.
final Set<String> _refusedSummaries = {};

/// Forget refusals, e.g. after logging in again (and in tests).
void resetSummaryRefusals() => _refusedSummaries.clear();

Future<Map<String, dynamic>> _postSummary(Dio? client, String path, Map<String, dynamic> criteria) async {
  if (_refusedSummaries.contains(path)) throw SummaryUnavailable(path);
  final dio = client ?? DioClient().dio;
  final tenantId = envConfig.variables.tenantId;
  try {
    final response = await dio.post(
      path,
      queryParameters: {'tenantId': tenantId},
      data: criteria,
      // A 401 here means "not allowed to call this API", not an expired
      // login: do not refresh the token and retry.
      options: Options(extra: {suppressSessionExpiryExtraKey: true}),
    );
    return Map<String, dynamic>.from(response.data as Map);
  } on DioException catch (e) {
    final status = e.response?.statusCode;
    if (status == 401 || status == 403 || status == 404) _refusedSummaries.add(path);
    rethrow;
  }
}

Future<InstallationSummary> fetchInstallationSummary({Dio? client}) async {
  final tenantId = envConfig.variables.tenantId;
  final json = await _postSummary(client, 'activity/v1/activities/_summary', {
    'ActivityFacility': {'tenantId': tenantId},
  });
  return InstallationSummary.fromJson(json);
}

Future<AmcSummary> fetchAmcSummary({Dio? client}) async {
  final tenantId = envConfig.variables.tenantId;
  final json = await _postSummary(client, 'asset-amc/v1/visit/_summary', {
    'searchCriteria': {'tenantId': tenantId},
  });
  return AmcSummary.fromJson(json);
}

Map<String, int> _counts(Object? node) => {
  if (node is Map)
    for (final e in node.entries)
      if (_int(e.value) != null) e.key.toString(): _int(e.value)!,
};

int? _int(Object? v) => v is num ? v.toInt() : int.tryParse('${v ?? ''}');
