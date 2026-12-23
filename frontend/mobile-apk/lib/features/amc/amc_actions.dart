import 'package:flutter/widgets.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../blocs/inbox_type/inbox_type.dart';
import '../../blocs/report_type/report_type.dart';
import '../../blocs/scheduled_visit/scheduled_visit.dart';
import '../../blocs/selected_amc_origin/selected_amc_origin.dart';
import '../../blocs/selected_scheduled_visit/selected_scheduled_visit.dart';
import '../../model/scheduled_visit/scheduled_visit.dart';
import '../../repositories/scheduled_visit_repo.dart';
import '../../router/app_router.dart';
import '../../utils/utils.dart';
import '../shell/bottom_nav.dart';
import 'amc_item.dart';

/// Opens a visit, setting the same blocs the old lists set. New,
/// in-progress and rejected visits open the report hub, Pending OTP the code
/// screen, and sent visits the read-only summary.
Future<void> openAmcVisit(BuildContext context, ScheduledVisit visit, AmcStatus status) async {
  context.read<SelectedScheduledVisitBloc>().add(SelectedScheduledVisitEvent.select(visit));
  void report(String kind) => context.read<ReportTypeBloc>().add(ReportTypeEvent.typeSelected(kind));
  void origin(FormOrigin o) => context.read<SelectedAmcOriginBloc>().add(SelectedAmcOriginEvent.select(o));

  switch (status) {
    case AmcStatus.fresh:
    case AmcStatus.inProgress:
      // A2: the visit report hub (form, photos, send).
      report('new-report');
      origin(FormOrigin.overallSummary);
      await context.router.push(FieldAmcReportRoute(visit: visit));
    case AmcStatus.pendingCode:
      report('submitted');
      await context.router.push(FieldAmcCodeRoute(visit: visit));
    case AmcStatus.pending:
      report('submitted');
      origin(FormOrigin.submitted);
      await context.router.push(FieldAmcSummaryRoute(visit: visit));
    case AmcStatus.rejected:
      // Rework: the hub with the reviewer's reasons (old: reasons page, then
      // the form with origin submitForApproval, then media with checkboxes).
      report('inbox');
      context.read<InboxTypeBloc>().add(const InboxTypeEvent.typeSelected(1));
      origin(FormOrigin.submitForApproval);
      await context.router.push(FieldAmcReportRoute(visit: visit));
    case AmcStatus.approved:
      report('inbox');
      context.read<InboxTypeBloc>().add(const InboxTypeEvent.typeSelected(2));
      origin(FormOrigin.submitted);
      await context.router.push(FieldAmcSummaryRoute(visit: visit));
  }
}

/// A visit whose send failed: send it again (Sending screen, then the code).
Future<void> resendAmcVisit(BuildContext context, ScheduledVisit visit) async {
  context.read<SelectedScheduledVisitBloc>().add(SelectedScheduledVisitEvent.select(visit));
  context.read<ReportTypeBloc>().add(const ReportTypeEvent.typeSelected('new-report'));
  context.read<SelectedAmcOriginBloc>().add(const SelectedAmcOriginEvent.select(FormOrigin.overallSummary));
  await context.router.push(FieldAmcSendRoute(visit: visit));
}

/// Final prototype "Next AMC Visit": the visit still to do with the
/// soonest due date (other than [exceptId]) opens on its report hub, over
/// Home → AMC list. With none left, the AMC list opens.
Future<void> openNextAmcVisit(BuildContext context, {String? exceptId}) async {
  final router = context.router;
  final selected = context.read<SelectedScheduledVisitBloc>();
  final reportType = context.read<ReportTypeBloc>();
  final origin = context.read<SelectedAmcOriginBloc>();
  ScheduledVisit? next;
  try {
    final page = await ScheduledVisitRepository(context.read<ScheduledVisitBloc>().isar).fetchByWorkflowStatus(
      statuses: [WORKFLOW_STATUS_AMC_FIELD_STAFF.SCHEDULED.name],
    );
    final far = DateTime(9999);
    final todo = page.items.where((v) => (v.id ?? '').isNotEmpty && v.id != exceptId).toList()
      ..sort((a, b) => (a.scheduledDate ?? far).compareTo(b.scheduledDate ?? far));
    next = todo.firstOrNull;
  } catch (_) {
    next = null;
  }
  if (!context.mounted) return;
  if (next == null) {
    await openAmcModule(context, tab: AmcTab.assigned.name, fresh: true);
    return;
  }
  await openAmcModule(context, tab: AmcTab.assigned.name, fresh: true);
  selected.add(SelectedScheduledVisitEvent.select(next));
  reportType.add(const ReportTypeEvent.typeSelected('new-report'));
  origin.add(const SelectedAmcOriginEvent.select(FormOrigin.overallSummary));
  await router.push(FieldAmcReportRoute(visit: next));
}

