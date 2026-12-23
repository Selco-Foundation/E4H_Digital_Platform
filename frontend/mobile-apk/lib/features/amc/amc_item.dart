import 'package:field_ui/field_ui.dart';
import 'package:flutter/widgets.dart';

import '../../model/scheduled_visit/scheduled_visit.dart';
import '../../utils/utils.dart';
import '../i18n/amc_text.dart';
import '../i18n/shell_text.dart';
import '../i18n/ui_text.dart';
import '../installations/installation_card_view.dart';

/// AMC list tabs, one per old AMC list: New AMC Report (select facility),
/// Pending OTP Approval and Pending Approval (draft page), Rejected and
/// Approved (inbox). Final prototype: scheduled visits past their due date
/// have their own Delayed tab.
enum AmcTab { assigned, delayed, pendingCode, pending, rejected, approved }

/// Workflow statuses each tab lists (the old pages' lists).
List<String> amcStatusesFor(AmcTab tab) => switch (tab) {
  AmcTab.assigned || AmcTab.delayed => [WORKFLOW_STATUS_AMC_FIELD_STAFF.SCHEDULED.name],
  AmcTab.pendingCode => [WORKFLOW_STATUS_AMC_FIELD_STAFF.PENDING_OTP_APPROVAL.name],
  AmcTab.pending => [WORKFLOW_STATUS_AMC_FIELD_STAFF.PENDING_APPROVAL.name],
  AmcTab.rejected => [WORKFLOW_STATUS_AMC_FIELD_STAFF.REJECTED.name],
  AmcTab.approved => [WORKFLOW_STATUS_AMC_FIELD_STAFF.APPROVED.name],
};

UiText amcTabLabel(AmcTab tab) => switch (tab) {
  AmcTab.assigned => AmcText.tabAssigned,
  AmcTab.delayed => HomeText.delayed,
  AmcTab.pendingCode => AmcText.tabPendingCode,
  AmcTab.pending => AmcText.tabPending,
  AmcTab.rejected => AmcText.tabRejected,
  AmcTab.approved => AmcText.tabApproved,
};

/// What a card shows for its visit and which action it offers.
enum AmcStatus { fresh, inProgress, pendingCode, pending, rejected, approved }

/// Chip of a card; a scheduled visit past its due date is "Delayed" (red).
(UiText, FieldChipTone) amcCardChip(AmcStatus s, {required bool late}) =>
    late && (s == AmcStatus.fresh || s == AmcStatus.inProgress) ? (HomeText.delayed, FieldChipTone.failed) : amcChipOf(s);

(UiText, FieldChipTone) amcChipOf(AmcStatus s) => switch (s) {
  AmcStatus.fresh => (AmcText.statusNew, FieldChipTone.success),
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

  /// Due date (the visit's scheduled date) and the previous visit's date.
  DateTime? get due => visit.scheduledDate;
  /// Null when never serviced: the server sends 0 (1 Jan 1970) then.
  DateTime? get lastService {
    final d = visit.lastVisitDate;
    return d == null || d.millisecondsSinceEpoch <= 0 ? null : d;
  }

  /// Due before today and not sent yet (server "delayed" rule, by day).
  bool late([DateTime? now]) {
    final d = due;
    if (d == null || visit.status != WORKFLOW_STATUS_AMC_FIELD_STAFF.SCHEDULED.name) return false;
    final today = _day(now ?? DateTime.now());
    return _day(d.toLocal()).isBefore(today);
  }

  /// Due today (the card adds "· Today").
  bool dueToday([DateTime? now]) => due != null && _day(due!.toLocal()) == _day(now ?? DateTime.now());

  /// Whole days from today to the due date (negative when late).
  int? daysToDue([DateTime? now]) => due == null ? null : _day(due!.toLocal()).difference(_day(now ?? DateTime.now())).inDays;

  /// System type, capacity and solution design (for "Solar System"). The
  /// visit's `additionalDetails` carries the installation's own values
  /// (`systemType`, `totalSystemCapacity`, `solarSolutionDesignType`, sent by
  /// amc-registry since 23 Dec 2026); the facility's details are the fallback.
  String get systemType => _extra('systemType').ifEmpty((visit.facility?.facilityDetails?.systemType ?? '').trim());
  String get capacity => _extra('totalSystemCapacity');
  String get solutionDesign =>
      _extra('solarSolutionDesignType').ifEmpty((visit.facility?.facilityDetails?.solar_solution_design_type ?? '').trim());

  String _extra(String key) => (visit.additionalDetails?[key] ?? '').toString().trim();

  /// Boundary codes of the facility's district and block, as the server's
  /// district / block filters take them ("India_<State>_<District>").
  String get districtCode => _codeUpTo(3);
  String get blockCode => _codeUpTo(4);

  String _codeUpTo(int n) {
    final parts = (visit.facility?.boundaryCode ?? '').split('_');
    return parts.length > n ? parts.take(n).join('_') : '';
  }
}

DateTime _day(DateTime d) => DateTime(d.year, d.month, d.day);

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

/// "Solar System:" of a visit, as the installation cards show it ("(5 kWp),
/// AC Hybrid"): the system type, else the type of its solution design
/// (`system_code` in the app data), else the design's name.
String amcSystemText(BuildContext context, AmcFacts f) {
  if (f.systemType.isNotEmpty) {
    final cap = capacityText(f.capacity);
    return [if (cap.isNotEmpty) '($cap)', systemTypeName(context, f.systemType)].join(', ');
  }
  if (f.solutionDesign.isEmpty) return '';
  final type = designSystemCode(context, f.solutionDesign);
  if (type.isNotEmpty) return systemTypeName(context, type);
  if (f.solutionDesign.isNotEmpty) return systemDisplayName(context, f.solutionDesign);
  return '';
}

extension on String {
  String ifEmpty(String other) => isEmpty ? other : this;
}
