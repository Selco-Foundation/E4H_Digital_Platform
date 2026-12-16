import 'package:field_ui/field_ui.dart';

import '../../model/scheduled_visit/scheduled_visit.dart';
import '../../utils/utils.dart';
import '../i18n/amc_text.dart';
import '../i18n/ui_text.dart';

/// AMC list tabs, one per old AMC list: New AMC Report (select facility),
/// Pending OTP Approval and Pending Approval (draft page), Rejected and
/// Approved (inbox).
enum AmcTab { assigned, pendingCode, pending, rejected, approved }

/// Workflow statuses each tab lists (the old pages' lists).
List<String> amcStatusesFor(AmcTab tab) => switch (tab) {
  AmcTab.assigned => [WORKFLOW_STATUS_AMC_FIELD_STAFF.SCHEDULED.name],
  AmcTab.pendingCode => [WORKFLOW_STATUS_AMC_FIELD_STAFF.PENDING_OTP_APPROVAL.name],
  AmcTab.pending => [WORKFLOW_STATUS_AMC_FIELD_STAFF.PENDING_APPROVAL.name],
  AmcTab.rejected => [WORKFLOW_STATUS_AMC_FIELD_STAFF.REJECTED.name],
  AmcTab.approved => [WORKFLOW_STATUS_AMC_FIELD_STAFF.APPROVED.name],
};

UiText amcTabLabel(AmcTab tab) => switch (tab) {
  AmcTab.assigned => AmcText.tabAssigned,
  AmcTab.pendingCode => AmcText.tabPendingCode,
  AmcTab.pending => AmcText.tabPending,
  AmcTab.rejected => AmcText.tabRejected,
  AmcTab.approved => AmcText.tabApproved,
};

/// What a card shows for its visit and which action it offers.
enum AmcStatus { fresh, inProgress, pendingCode, pending, rejected, approved }

(UiText, FieldChipTone) amcChipOf(AmcStatus s) => switch (s) {
  AmcStatus.fresh => (AmcText.statusNew, FieldChipTone.neutral),
  AmcStatus.inProgress => (AmcText.statusInProgress, FieldChipTone.warning),
  AmcStatus.pendingCode => (AmcText.tabPendingCode, FieldChipTone.warning),
  AmcStatus.pending => (AmcText.tabPending, FieldChipTone.warning),
  AmcStatus.rejected => (AmcText.tabRejected, FieldChipTone.failed),
  AmcStatus.approved => (AmcText.tabApproved, FieldChipTone.success),
};

/// Card facts of one visit.
class AmcFacts {
  AmcFacts(this.visit) : locality = parseBoundaryCodeLocality(visit.facility?.boundaryCode);

  final ScheduledVisit visit;
  final BoundaryCodeLocality locality;

  String get id => (visit.id ?? '').trim();
  String get name => visit.facility?.facilityName ?? '—';
  String get state => locality.state;
  String get district => locality.district;
  String get block => locality.block;
  String get place => [district, block].where((e) => e.isNotEmpty).join(', ');

  /// "2 / 4": visit number out of the visits in the AMC.
  String get amcNumber => formatAmcNumber(
    visit.visitNumber,
    visit.amcConfiguration?.durationMonths,
    visit.amcConfiguration?.visitFrequencyMonths,
  );

  /// The date the old cards showed (last workflow change).
  DateTime? get date => visit.displayDate;
}

/// Card status: scheduled visits are New until the form is saved on the
/// phone, then In progress.
AmcStatus amcStatusOf(ScheduledVisit v, {required bool started}) {
  final s = v.status;
  if (s == WORKFLOW_STATUS_AMC_FIELD_STAFF.PENDING_OTP_APPROVAL.name) return AmcStatus.pendingCode;
  if (s == WORKFLOW_STATUS_AMC_FIELD_STAFF.PENDING_APPROVAL.name) return AmcStatus.pending;
  if (s == WORKFLOW_STATUS_AMC_FIELD_STAFF.REJECTED.name) return AmcStatus.rejected;
  if (s == WORKFLOW_STATUS_AMC_FIELD_STAFF.APPROVED.name) return AmcStatus.approved;
  return started ? AmcStatus.inProgress : AmcStatus.fresh;
}
