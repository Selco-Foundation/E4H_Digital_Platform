import 'package:field_ui/field_ui.dart';

import '../../model/activity_facility_workflow/activity_facility_workflow.dart';
import '../../utils/utils.dart';
import '../home/home_counts.dart';
import '../i18n/installations_text.dart';
import '../i18n/shell_text.dart';
import '../i18n/ui_text.dart';

/// Tabs of the Installations list. Supervisors also get [review].
enum InstallationTab { assigned, review, approved, pending, rejected }

/// What a card shows as its chip and which actions it offers.
enum InstallationStatus { fresh, inProgress, waitingSync, review, pending, approved, rejected }

List<InstallationTab> tabsFor(USER_TYPES type) =>
    type == USER_TYPES.SUPERVISOR
        ? const [
          InstallationTab.assigned,
          InstallationTab.review,
          InstallationTab.approved,
          InstallationTab.pending,
          InstallationTab.rejected,
        ]
        : const [InstallationTab.assigned, InstallationTab.approved, InstallationTab.pending, InstallationTab.rejected];

List<String> statusesFor(InstallationTab tab, USER_TYPES type) {
  final sup = type == USER_TYPES.SUPERVISOR;
  return switch (tab) {
    InstallationTab.assigned => sup ? HomeStatuses.supAssigned : HomeStatuses.staffAssigned,
    InstallationTab.review => HomeStatuses.supForReview,
    InstallationTab.approved => sup ? HomeStatuses.supApproved : HomeStatuses.staffApproved,
    InstallationTab.pending => sup ? HomeStatuses.supPending : HomeStatuses.staffPending,
    InstallationTab.rejected => sup ? HomeStatuses.supRejected : HomeStatuses.staffRejected,
  };
}

UiText tabLabel(InstallationTab t) => switch (t) {
  InstallationTab.assigned => HomeText.assigned,
  InstallationTab.review => HomeText.forReview,
  InstallationTab.approved => HomeText.approved,
  InstallationTab.pending => HomeText.pendingApproval,
  InstallationTab.rejected => HomeText.rejected,
};

/// Status of one record. [localUnsent] = saved on the phone, not sent.
InstallationStatus statusOf(
  ActivityFacilityWorkflow wf,
  USER_TYPES type, {
  required bool localUnsent,
  required double progress,
}) {
  if (localUnsent) return InstallationStatus.waitingSync;
  final s = wf.status ?? '';
  for (final tab in InstallationTab.values) {
    if (tab == InstallationTab.review && type != USER_TYPES.SUPERVISOR) continue;
    if (!statusesFor(tab, type).contains(s)) continue;
    return switch (tab) {
      InstallationTab.assigned => progress > 0 ? InstallationStatus.inProgress : InstallationStatus.fresh,
      InstallationTab.review => InstallationStatus.review,
      InstallationTab.approved => InstallationStatus.approved,
      InstallationTab.pending => InstallationStatus.pending,
      InstallationTab.rejected => InstallationStatus.rejected,
    };
  }
  return progress > 0 ? InstallationStatus.inProgress : InstallationStatus.fresh;
}

(UiText, FieldChipTone) chipOf(InstallationStatus s) => switch (s) {
  InstallationStatus.fresh => (InstallationsText.statusNew, FieldChipTone.success),
  InstallationStatus.inProgress => (InstallationsText.statusProgress, FieldChipTone.warning),
  InstallationStatus.waitingSync => (InstallationsText.statusSync, FieldChipTone.warning),
  InstallationStatus.review => (HomeText.forReview, FieldChipTone.warning),
  InstallationStatus.pending => (HomeText.pendingApproval, FieldChipTone.neutral),
  InstallationStatus.approved => (HomeText.approved, FieldChipTone.success),
  InstallationStatus.rejected => (HomeText.rejected, FieldChipTone.failed),
};

/// Plain fields of a record for the card, search, sort and filters.
class InstallationFacts {
  InstallationFacts(this.wf) : locality = parseBoundaryCodeLocality(wf.activityFacility.facility?.boundaryCode);

  final ActivityFacilityWorkflow wf;
  final BoundaryCodeLocality locality;

  String get id => wf.activityFacility.id;
  String get name => wf.activityFacility.facility?.facilityName ?? '—';
  String get district => _or(locality.district, wf.activityFacility.facility?.address?.district);
  String get block => _or(locality.block, wf.activityFacility.facility?.address?.block);
  String get state => _or(locality.state, wf.activityFacility.facility?.address?.state);
  String get place => [district, block].where((e) => e.isNotEmpty).join(', ');
  String get project => wf.activityFacility.fieldPlan?.project?.name ?? wf.activityFacility.fieldPlan?.name ?? '';
  String get projectId => wf.activityFacility.fieldPlan?.project?.id ?? '';

  /// Boundary codes of the facility's district and block
  /// ("India_<State>_<District>[_<Block>]"), as the server's filters take them.
  String get districtCode => _codeUpTo(3);
  String get blockCode => _codeUpTo(4);

  String _codeUpTo(int n) {
    final parts = (wf.activityFacility.facility?.boundaryCode ?? '').trim().split('_');
    if (parts.length <= n) return '';
    final code = parts.take(n).join('_');
    return code.contains('/') ? '' : code;
  }
  String get system {
    final d = wf.activityFacility.facility?.facilityDetails;
    return d?.solar_solution_design_type ?? d?.systemType ?? '';
  }

  /// System type set when the plan was scheduled (activity details, else
  /// the facility's copy of it).
  String get systemType {
    final a = wf.activityFacility.additionalDetails?.systemType?.trim() ?? '';
    return a.isNotEmpty ? a : (wf.activityFacility.facility?.facilityDetails?.systemType?.trim() ?? '');
  }

  /// Total system capacity of the plan ("3.5"), the custom one when CUSTOM.
  String get capacity => wf.activityFacility.additionalDetails?.systemCapacity ?? '';

  DateTime? get start => wf.activityFacility.scheduledAt ?? wf.activityFacility.activatedAt;

  /// When the installation was assigned: the Date filter's date.
  DateTime? get assigned => wf.activityFacility.assignedAt;

  static String _or(String a, String? b) => a.isNotEmpty ? a : (b ?? '');
}
