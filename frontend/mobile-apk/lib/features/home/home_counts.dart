import 'package:isar_community/isar.dart';

import '../../data/nosql/cache_unsubmitted_activity_facility.dart';
import '../../model/activity_facility/activity_facility.dart';
import '../../repositories/activity_facility_repo.dart';
import '../../repositories/app_init_repo.dart';
import '../../utils/utils.dart';
import 'home_summary.dart';

/// Installation numbers on Home. Null = could not be read.
class InstallationCounts {
  const InstallationCounts({
    this.assigned,
    this.forReview,
    this.pending,
    this.approved,
    this.rejected,
    this.projects,
    this.bookmarked,
  });

  final int? assigned;

  /// Supervisor only: reports field staff sent for review.
  final int? forReview;
  final int? pending;
  final int? approved;
  final int? rejected;
  final int? projects;
  final int? bookmarked;

  /// "Due Installations": work waiting on this user.
  int? get due => assigned == null ? null : assigned! + (forReview ?? 0);
}

/// Workflow statuses behind each Home row and Installations tab. They copy
/// the old app: New Report (select_health_facility.dart), Inbox tabs
/// (inbox.dart) and Pending Approval (draft.dart).
abstract final class HomeStatuses {
  /// Old "New Report": both assigned statuses, for every role.
  static final _assigned = [
    WORKFLOW_STATUS_FIELD_SUPERVISOR.ASSIGNED_TO_FIELD_SUPERVISOR.name,
    WORKFLOW_STATUS_FIELD_STAFF.ASSIGNED_TO_FIELD_STAFF.name,
  ];

  static final staffAssigned = _assigned;
  static final staffPending = [WORKFLOW_STATUS_FIELD_STAFF.SUBMITTED_BY_FIELD_STAFF.name];
  static final staffApproved = [
    WORKFLOW_STATUS_FIELD_STAFF.APPROVED_BY_SUPERVISOR.name,
    WORKFLOW_STATUS_FIELD_STAFF.APPROVED_BY_QC_SPOC.name,
    WORKFLOW_STATUS_FIELD_SUPERVISOR.SUBMITTED_BY_SUPERVISOR.name,
    WORKFLOW_STATUS_FIELD_STAFF.PENDING_APPROVAL_FLAGGED_FOR_QC.name,
  ];
  static final staffRejected = [
    WORKFLOW_STATUS_FIELD_STAFF.REJECTED_BY_FIELD_SUPERVISOR.name,
    WORKFLOW_STATUS_FIELD_STAFF.REJECTED_BY_QC_SPOC.name,
  ];

  static final supAssigned = _assigned;
  static final supForReview = [WORKFLOW_STATUS_FIELD_SUPERVISOR.SUBMITTED_BY_FIELD_STAFF.name];
  static final supPending = [
    WORKFLOW_STATUS_FIELD_SUPERVISOR.SUBMITTED_BY_SUPERVISOR.name,
    WORKFLOW_STATUS_FIELD_SUPERVISOR.PENDING_APPROVAL_FLAGGED_FOR_QC.name,
  ];
  static final supApproved = [WORKFLOW_STATUS_FIELD_SUPERVISOR.APPROVED_BY_QC_SPOC.name];
  static final supRejected = [WORKFLOW_STATUS_FIELD_SUPERVISOR.REJECTED_BY_QC_SPOC.name];
}

/// Reports saved on the phone and not sent whose last known status is not
/// in [statuses]. Pending Approval lists them too, as the old Draft page did.
Future<int> unsentOutside(Isar isar, USER_TYPES type, List<String> statuses) async {
  final rows = await isar.cacheUnsubmittedActivityFacilitys.where().userTypeEqualTo(type.name).findAll();
  return rows.where((e) => !statuses.contains(e.status)).length;
}

/// One call to activities/_summary; Home sums the same statuses each tab
/// lists. When it fails (offline, or a server without it) each count comes
/// from activities/_search, and offline from the reports cached on the phone,
/// like the old Home did.
Future<InstallationCounts> fetchInstallationCounts(
  Isar isar,
  USER_TYPES type, {
  Future<int> Function()? bookmarks,
  Future<InstallationSummary> Function()? summary,
}) async {
  final sup = type == USER_TYPES.SUPERVISOR;
  final lists = [
    sup ? HomeStatuses.supAssigned : HomeStatuses.staffAssigned,
    if (sup) HomeStatuses.supForReview,
    sup ? HomeStatuses.supPending : HomeStatuses.staffPending,
    sup ? HomeStatuses.supApproved : HomeStatuses.staffApproved,
    sup ? HomeStatuses.supRejected : HomeStatuses.staffRejected,
  ];

  InstallationSummary? server;
  try {
    server = await (summary ?? fetchInstallationSummary)();
  } catch (_) {
    server = null;
  }

  final List<int?> r;
  if (server != null) {
    r = [for (final l in lists) server.sum(l)];
  } else {
    final remote = ActivityFacilityRemoteRepository();
    final cache = ActivityFacilityRepository(isar);
    final body = ActivityFacilitySearchModel(tenantId: envConfig.variables.tenantId);
    Future<int?> count(List<String> statuses) async {
      try {
        return await remote.searchByWorkflowCount(body: body, workflowStatuses: statuses);
      } catch (_) {
        try {
          return (await cache.readCache(statuses)).length;
        } catch (_) {
          return null;
        }
      }
    }

    r = await Future.wait([for (final l in lists) count(l)]);
  }
  if (!sup) r.insert(1, null); // no "For Review" row for field staff

  final pendingStatuses = sup ? HomeStatuses.supPending : HomeStatuses.staffPending;
  final unsent = await unsentOutside(isar, type, pendingStatuses).then<int?>((n) => n, onError: (_) => null);
  return InstallationCounts(
    assigned: r[0],
    forReview: r[1],
    // Reports saved on the phone and not sent are listed under Pending too.
    pending: r[2] == null ? null : r[2]! + (unsent ?? 0),
    approved: r[3],
    rejected: r[4],
    projects: server?.projectCount,
    // Bookmarks are stored on the phone.
    bookmarked: bookmarks == null ? null : await bookmarks().then<int?>((n) => n, onError: (_) => null),
  );
}
