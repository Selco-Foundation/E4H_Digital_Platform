import 'package:flutter/widgets.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../blocs/inbox_type/inbox_type.dart';
import '../../blocs/report_type/report_type.dart';
import '../../blocs/selected_amc_origin/selected_amc_origin.dart';
import '../../blocs/selected_scheduled_visit/selected_scheduled_visit.dart';
import '../../model/scheduled_visit/scheduled_visit.dart';
import '../../router/app_router.dart';
import '../../utils/utils.dart';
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

/// Old "Submit for approval" on a scheduled visit with a saved form: the
/// end user's code (OTP) screen.
Future<void> submitAmcVisit(BuildContext context, ScheduledVisit visit) async {
  context.read<SelectedScheduledVisitBloc>().add(SelectedScheduledVisitEvent.select(visit));
  context.read<ReportTypeBloc>().add(const ReportTypeEvent.typeSelected('new-report'));
  context.read<SelectedAmcOriginBloc>().add(const SelectedAmcOriginEvent.select(FormOrigin.overallSummary));
  await context.router.push(FieldAmcCodeRoute(visit: visit));
}

/// A visit whose send failed: send it again (Sending screen, then the code).
Future<void> resendAmcVisit(BuildContext context, ScheduledVisit visit) async {
  context.read<SelectedScheduledVisitBloc>().add(SelectedScheduledVisitEvent.select(visit));
  context.read<ReportTypeBloc>().add(const ReportTypeEvent.typeSelected('new-report'));
  context.read<SelectedAmcOriginBloc>().add(const SelectedAmcOriginEvent.select(FormOrigin.overallSummary));
  await context.router.push(FieldAmcSendRoute(visit: visit));
}
