import 'package:flutter/widgets.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../blocs/cache_activity_facility_asset/cache_activity_facility_asset.dart';
import '../../blocs/inbox_type/inbox_type.dart';
import '../../blocs/report_type/report_type.dart';
import '../../blocs/selected_activity_facility/selected_activity_facility.dart';
import '../../data/nosql/cache_activity_facility_asset.dart';
import '../../model/activity_facility_workflow/activity_facility_workflow.dart';
import '../../router/app_router.dart';
import '../../utils/utils.dart';
import '../report/rejection.dart';
import 'installation_item.dart';

/// Opens a record in the old report screens, setting the same blocs the old
/// lists set. New, in-progress and rejected reports open the new hub (I1,
/// I6); review and view-only records open the new summary (I8).
Future<void> openInstallation(
  BuildContext context,
  ActivityFacilityWorkflow wf,
  InstallationStatus status,
  USER_TYPES type,
) async {
  context.read<SelectedActivityFacilityBloc>().add(SelectedActivityFacilityEvent.select(wf));
  final refresh = DateTime.now().millisecondsSinceEpoch;
  void report(String kind) => context.read<ReportTypeBloc>().add(ReportTypeEvent.typeSelected(kind));
  void inbox(int i) => context.read<InboxTypeBloc>().add(InboxTypeEvent.typeSelected(i));

  switch (status) {
    case InstallationStatus.fresh:
    case InstallationStatus.inProgress:
      report('new-report');
      context.read<CacheActivityFacilityAssetBloc>().add(
        CacheActivityFacilityAssetEvent.add(CacheActivityFacilityAsset(activityFacilityId: wf.activityFacility.id)),
      );
      await context.router.push(const FieldReportHubRoute());
    case InstallationStatus.waitingSync:
      report('submitted');
      await context.router.push(OverallAssetSummaryRoute(refresh: refresh));
    case InstallationStatus.pending:
      // The user's own submission opens like the old "Pending approval" list;
      // later stages open read-only like the old inbox.
      final own =
          type == USER_TYPES.SUPERVISOR
              ? WORKFLOW_STATUS_FIELD_SUPERVISOR.SUBMITTED_BY_SUPERVISOR.name
              : WORKFLOW_STATUS_FIELD_STAFF.SUBMITTED_BY_FIELD_STAFF.name;
      if (wf.status == own) {
        report('submitted');
        await context.router.push(OverallAssetSummaryRoute(refresh: refresh));
      } else {
        report('inbox');
        inbox(2);
        await context.router.push(FieldReviewRoute(canEdit: false));
      }
    case InstallationStatus.review:
      // I8: read-only summary; Add More Details opens the hub as supervisor.
      report('inbox');
      inbox(0);
      await context.router.push(FieldReviewRoute());
    case InstallationStatus.rejected:
      if (canFixRejection(wf.status, type.name)) {
        // I6: the hub in fix mode (Needs fix steps, resubmit).
        report('inbox');
        inbox(1);
        context.read<CacheActivityFacilityAssetBloc>().add(
          CacheActivityFacilityAssetEvent.add(CacheActivityFacilityAsset(activityFacilityId: wf.activityFacility.id)),
        );
        await context.router.push(const FieldReportHubRoute());
      } else {
        // Field staff report the QC sent back: view-only, the supervisor fixes it.
        report('inbox');
        inbox(1);
        await context.router.push(SubmitForApprovalRoute(refresh: refresh));
      }
    case InstallationStatus.approved:
      report('inbox');
      inbox(2);
      await context.router.push(FieldReviewRoute(canEdit: false));
  }
}
