import 'package:isar_community/isar.dart';

import '../../model/activity_facility/activity_facility.dart';
import '../../repositories/activity_facility_repo.dart';
import '../../repositories/app_init_repo.dart';
import '../../utils/utils.dart';
import '../new_ui_flags.dart';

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

/// Workflow statuses behind each Home row.
abstract final class HomeStatuses {
  static final staffAssigned = [WORKFLOW_STATUS_FIELD_STAFF.ASSIGNED_TO_FIELD_STAFF.name];
  static final staffPending = [
    WORKFLOW_STATUS_FIELD_STAFF.SUBMITTED_BY_FIELD_STAFF.name,
    WORKFLOW_STATUS_FIELD_STAFF.PENDING_APPROVAL_FLAGGED_FOR_QC.name,
    WORKFLOW_STATUS_FIELD_SUPERVISOR.SUBMITTED_BY_SUPERVISOR.name,
  ];
  static final staffApproved = [
    WORKFLOW_STATUS_FIELD_STAFF.APPROVED_BY_SUPERVISOR.name,
    WORKFLOW_STATUS_FIELD_STAFF.APPROVED_BY_QC_SPOC.name,
  ];
  static final staffRejected = [
    WORKFLOW_STATUS_FIELD_STAFF.REJECTED_BY_FIELD_SUPERVISOR.name,
    WORKFLOW_STATUS_FIELD_STAFF.REJECTED_BY_QC_SPOC.name,
  ];

  static final supAssigned = [WORKFLOW_STATUS_FIELD_SUPERVISOR.ASSIGNED_TO_FIELD_SUPERVISOR.name];
  static final supForReview = [WORKFLOW_STATUS_FIELD_SUPERVISOR.SUBMITTED_BY_FIELD_STAFF.name];
  static final supPending = [
    WORKFLOW_STATUS_FIELD_SUPERVISOR.SUBMITTED_BY_SUPERVISOR.name,
    WORKFLOW_STATUS_FIELD_SUPERVISOR.PENDING_APPROVAL_FLAGGED_FOR_QC.name,
  ];
  static final supApproved = [WORKFLOW_STATUS_FIELD_SUPERVISOR.APPROVED_BY_QC_SPOC.name];
  static final supRejected = [WORKFLOW_STATUS_FIELD_SUPERVISOR.REJECTED_BY_QC_SPOC.name];
}

/// Reads each count from activities/_search (count only); offline it falls
/// back to the reports cached on the phone, like the old Home did.
Future<InstallationCounts> fetchInstallationCounts(
  Isar isar,
  USER_TYPES type, {
  Future<int> Function()? bookmarks,
}) async {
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

  final sup = type == USER_TYPES.SUPERVISOR;
  final r = await Future.wait([
    count(sup ? HomeStatuses.supAssigned : HomeStatuses.staffAssigned),
    sup ? count(HomeStatuses.supForReview) : Future.value(null),
    count(sup ? HomeStatuses.supPending : HomeStatuses.staffPending),
    count(sup ? HomeStatuses.supApproved : HomeStatuses.staffApproved),
    count(sup ? HomeStatuses.supRejected : HomeStatuses.staffRejected),
  ]);
  return InstallationCounts(
    assigned: r[0],
    forReview: r[1],
    pending: r[2],
    approved: r[3],
    rejected: r[4],
    // DUMMY-BACKEND: projects count (no API gives the user's project count).
    projects: kNewUiDummyBackend ? 2 : null,
    // Bookmarks are stored on the phone.
    bookmarked: bookmarks == null ? null : await bookmarks().then<int?>((n) => n, onError: (_) => null),
  );
}
