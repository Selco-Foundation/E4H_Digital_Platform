import 'package:digit_forms_engine/blocs/forms/forms.dart';
import 'package:digit_scanner/blocs/scanner.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../blocs/asset_type/asset_type.dart';
import '../blocs/inbox_type/inbox_type.dart';
import '../blocs/report_type/report_type.dart';
import '../blocs/selected_activity_facility/selected_activity_facility.dart';
import '../blocs/selected_amc_origin/selected_amc_origin.dart';
import '../blocs/selected_scheduled_visit/selected_scheduled_visit.dart';
import '../blocs/specification/specification.dart';
import '../blocs/userbloc.dart';
import '../router/app_router.dart';
import '../widgets/navigation/drawer.dart';
import '../widgets/navigation/navbar.dart';

const _newUiRoutes = {
  FieldHomeRoute.name,
  FieldInstallationsRoute.name,
  FieldBookmarkedRoute.name,
  FieldReportHubRoute.name,
  FieldReviewRoute.name,
  FieldAmcRoute.name,
  FieldAmcReportRoute.name,
  FieldAmcPhotosRoute.name,
  FieldAmcCodeRoute.name,
  FieldAmcSendRoute.name,
  FieldAmcSummaryRoute.name,
  FieldAssessmentRoute.name,
  FieldAssessmentSentRoute.name,
  FieldUnitStepRoute.name,
  FieldFormStepRoute.name,
  FieldPhotoStepRoute.name,
  FieldDocumentStepRoute.name,
  FieldSendStepRoute.name,
  FieldSendProgressRoute.name,
  FieldDownloadReportsRoute.name,
  FieldHelpRoute.name,
  FieldLegalRoute.name,
};

@RoutePage()
class AuthenticatedScreenWrapper extends StatelessWidget {
  const AuthenticatedScreenWrapper({Key? key}) : super(key: key);

  @override
  Widget build(BuildContext context) => MultiBlocProvider(
          providers: [
            BlocProvider(create: (context) => UserBloc()),
            BlocProvider(create: (context) => AssetTypeBloc()),
            BlocProvider(create: (context) => SpecificationBloc()),
            BlocProvider(create: (context) => ReportTypeBloc()),
            BlocProvider(create: (context) => InboxTypeBloc()),
            BlocProvider(create: (context) => SelectedActivityFacilityBloc()),
            BlocProvider(create: (context) => SelectedScheduledVisitBloc()),
            BlocProvider(create: (context) => SelectedAmcOriginBloc()),
            BlocProvider(
                create: (context) =>
                    DigitScannerBloc(const DigitScannerState())),
            BlocProvider(
              create: (_) => FormsBloc(),
            ),
          ],
          child: AutoRouter(
            builder: (context, content) {
              // New-UI pages draw their own header and menu.
              final newUi = _newUiRoutes.contains(context.watchRouter.current.name);
              return Scaffold(
                body: content,
                appBar: newUi ? null : const Navbar(),
                drawer: newUi ? null : const CustomDrawer(),
              );
            },
          ));
}
