import 'package:auto_route/auto_route.dart';
import 'package:flutter/material.dart';

import '../model/scheduled_visit/scheduled_visit.dart';
import '../features/auth/forgot_password_page.dart';
import '../features/home/home_page.dart';
import '../features/installations/bookmarked_page.dart';
import '../features/installations/installations_page.dart';
import '../features/report/rejection.dart';
import '../features/report/report_hub_page.dart';
import '../features/report/review_page.dart';
import '../features/amc/amc_page.dart';
import '../features/amc/amc_report_hub_page.dart';
import '../features/amc/amc_photos_page.dart';
import '../features/amc/amc_code_page.dart';
import '../features/amc/amc_send_page.dart';
import '../features/amc/amc_summary_page.dart';
import '../features/assessment/assessment_page.dart';
import '../features/assessment/assessment_sent_page.dart';
import '../features/report/form_store.dart';
import '../features/shell/bottom_nav.dart';
import '../features/report/document_step_page.dart';
import '../features/report/document_store.dart';
import '../features/report/form_step_page.dart';
import '../features/report/photo_step_page.dart';
import '../features/report/photo_store.dart';
import '../features/report/send_progress_page.dart';
import '../features/installations/download_reports_page.dart';
import '../features/report/send_step_page.dart';
import '../features/report/send_store.dart';
import '../features/report/unit_step_page.dart';
import '../features/shell/help_page.dart';
import '../features/shell/legal_page.dart';
import '../features/shell/login_page.dart';
import '../features/shell/splash_page.dart';
import '../router/routes.dart';
import 'route_wrappers.dart';

export 'package:auto_route/auto_route.dart';

part 'app_router.gr.dart';

@AutoRouterConfig(modules: [])
class AppRouter extends _$AppRouter {
  @override
  RouteType get defaultRouteType => const RouteType.material();

  @override
  List<AutoRoute> get routes => [
        AutoRoute(
          page: UnauthenticatedRouteWrapper.page,
          path: '/',
          children: [
            AutoRoute(page: FieldSplashRoute.page, initial: true, path: Routes.fieldSplash),
            AutoRoute(page: FieldLoginRoute.page, path: Routes.fieldLogin),
            AutoRoute(page: FieldForgotPasswordRoute.page, path: Routes.fieldForgotPassword),
            // Help, Privacy and Terms open from login and from the side menu.
            AutoRoute(page: FieldHelpRoute.page, path: Routes.fieldHelp),
            AutoRoute(page: FieldLegalRoute.page, path: Routes.fieldLegal),
          ],
        ),
        AutoRoute(page: AuthenticatedRouteWrapper.page, path: '/', children: [
          AutoRoute(page: FieldHomeRoute.page, initial: true, path: Routes.fieldHome),
          AutoRoute(page: FieldInstallationsRoute.page, path: Routes.fieldInstallations),
          AutoRoute(page: FieldBookmarkedRoute.page, path: Routes.fieldBookmarked),
          AutoRoute(page: FieldReportHubRoute.page, path: Routes.fieldReportHub),
          AutoRoute(page: FieldReviewRoute.page, path: Routes.fieldReview),
          AutoRoute(page: FieldAmcRoute.page, path: Routes.fieldAmc),
          AutoRoute(page: FieldAmcReportRoute.page, path: Routes.fieldAmcReport),
          AutoRoute(page: FieldAmcPhotosRoute.page, path: Routes.fieldAmcPhotos),
          AutoRoute(page: FieldAmcCodeRoute.page, path: Routes.fieldAmcCode),
          AutoRoute(page: FieldAmcSendRoute.page, path: Routes.fieldAmcSend),
          AutoRoute(page: FieldAmcSummaryRoute.page, path: Routes.fieldAmcSummary),
          AutoRoute(page: FieldAssessmentRoute.page, path: Routes.fieldAssessment),
          AutoRoute(page: FieldAssessmentSentRoute.page, path: Routes.fieldAssessmentSent),
          AutoRoute(page: FieldUnitStepRoute.page, path: Routes.fieldUnitStep),
          AutoRoute(page: FieldFormStepRoute.page, path: Routes.fieldFormStep),
          AutoRoute(page: FieldPhotoStepRoute.page, path: Routes.fieldPhotoStep),
          AutoRoute(page: FieldDocumentStepRoute.page, path: Routes.fieldDocumentStep),
          AutoRoute(page: FieldSendStepRoute.page, path: Routes.fieldSendStep),
          AutoRoute(page: FieldSendProgressRoute.page, path: Routes.fieldSendProgress),
          AutoRoute(page: FieldDownloadReportsRoute.page, path: Routes.fieldDownloadReports),
          AutoRoute(page: FieldHelpRoute.page, path: Routes.fieldHelp),
          AutoRoute(page: FieldLegalRoute.page, path: Routes.fieldLegal),
        ])
      ];
}
