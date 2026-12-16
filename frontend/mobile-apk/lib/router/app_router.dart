import 'package:auto_route/auto_route.dart';
import 'package:digit_scanner/blocs/app_localization.dart';
import 'package:flutter/material.dart';

import '../model/assessment/assessment_mode.dart';
import '../model/assessment/assessment_form.dart';
import '../model/assessment/assessment_queue.dart';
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
import '../pages/add_new_asset.dart';
import '../pages/amc_draft.dart';
import '../pages/amc_dynamic_form.dart';
import '../pages/amc_home.dart';
import '../pages/amc_inbox.dart';
import '../pages/amc_media_upload.dart';
import '../pages/amc_otp.dart';
import '../pages/amc_rejection_reasons.dart';
import '../pages/amc_report_home.dart';
import '../pages/amc_select_facility.dart';
import '../pages/asset_count.dart';
import '../pages/asset_handover_document.dart';
import '../pages/warranty_card.dart';
import '../pages/asset_summary.dart';
import '../pages/asset_type_detail.dart';
import '../pages/assessment_draft.dart';
import '../pages/assessment_dynamic_form.dart';
import '../pages/assessment_home.dart';
import '../pages/assessment_select_facility.dart';
import '../pages/assessment_submission_success.dart';
import '../pages/assessment_work_home.dart';
import '../pages/authenticated.dart';
import '../pages/data_save_success.dart';
import '../pages/draft.dart';
import '../pages/dynamic_form.dart';
import '../pages/enter_otp.dart';
import '../pages/forgot_password.dart';
import '../pages/home.dart';
import '../pages/image_viewer.dart';
import '../pages/inbox.dart';
import '../pages/inbox_asset_summary.dart';
import '../pages/installation_completion_certificate.dart';
import '../pages/installation_images.dart';
import '../pages/installation_report_home.dart';
import '../pages/login.dart';
import '../pages/media_upload.dart';
import '../pages/overall_asset_summary.dart';
import '../pages/pdf_viewer.dart';
import '../pages/role_selection.dart';
import '../pages/select_asset_type.dart';
import '../pages/select_health_facility.dart';
import '../pages/setup_new_password.dart';
import '../pages/specification.dart';
import '../pages/submit_for_approval.dart';
import '../pages/submitted_save_success.dart';
import '../pages/sync_loading.dart';
import '../pages/unauthenticated.dart';
import '../pages/video_player.dart';
import '../pages/welcome.dart';
import '../router/routes.dart';
import '../utils/utils.dart';
import '../widgets/customized_digit_widget/qr_scanner.dart';
import '../repositories/assessment_draft_repo.dart';
import '../repositories/assessment_form_repo.dart';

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
            AutoRoute(
                page: FieldSplashRoute.page,
                initial: true,
                path: Routes.fieldSplash),
            AutoRoute(page: FieldLoginRoute.page, path: Routes.fieldLogin),
            AutoRoute(page: FieldForgotPasswordRoute.page, path: Routes.fieldForgotPassword),
            // Help, Privacy and Terms open from login and from the side menu.
            AutoRoute(page: FieldHelpRoute.page, path: Routes.fieldHelp),
            AutoRoute(page: FieldLegalRoute.page, path: Routes.fieldLegal),
            AutoRoute(page: WelcomeRoute.page, path: Routes.welcome),
            AutoRoute(page: LoginRoute.page, path: Routes.login),
            AutoRoute(
                page: ForgotPasswordRoute.page, path: Routes.forgotPassword),
            AutoRoute(page: EnterOtpRoute.page, path: Routes.enterOtp),
            AutoRoute(
                page: SetupNewPasswordRoute.page,
                path: Routes.setUpNewPassword),
          ],
        ),
        AutoRoute(page: AuthenticatedRouteWrapper.page, path: '/', children: [
          AutoRoute(
              page: FieldHomeRoute.page, initial: true, path: Routes.fieldHome),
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
          AutoRoute(page: HomeRoute.page, path: Routes.home),
          AutoRoute(
              page: InstallationReportRoute.page,
              path: Routes.installationReport),
          AutoRoute(
              page: SelectHealthFacilityRoute.page,
              path: Routes.selectHealthFacility),
          AutoRoute(page: AssetCountRoute.page, path: Routes.assetCount),
          AutoRoute(
              page: SelectAssetTypeRoute.page, path: Routes.selectAssetType),
          AutoRoute(page: SpecificationRoute.page, path: Routes.specification),
          AutoRoute(
              page: AssetTypeDetailRoute.page, path: Routes.assetTypeDetail),
          AutoRoute(page: AddNewAssetRoute.page, path: Routes.addNewAsset),
          AutoRoute(page: MediaUploadRoute.page, path: Routes.mediaUpload),
          AutoRoute(page: AssetSummaryRoute.page, path: Routes.assetSummary),
          AutoRoute(
              page: DataSaveSuccessRoute.page, path: Routes.dataSaveSuccess),
          AutoRoute(
              page: OverallAssetSummaryRoute.page,
              path: Routes.overallAssetSummary),
          AutoRoute(page: SyncLoadingRoute.page, path: Routes.syncLoading),
          AutoRoute(page: InboxRoute.page, path: Routes.inbox),
          AutoRoute(
              page: InboxAssetSummaryRoute.page,
              path: Routes.inboxAssetSummary),
          AutoRoute(
              page: SubmitForApprovalRoute.page,
              path: Routes.submitForApproval),
          AutoRoute(
              page: SubmittedSaveSuccessRoute.page,
              path: Routes.submittedSaveSuccess),
          AutoRoute(page: DraftRoute.page, path: Routes.draft),
          AutoRoute(page: ImageViewerRoute.page, path: Routes.imageViewer),
          AutoRoute(page: VideoPlayerRoute.page, path: Routes.videoViewer),
          AutoRoute(page: PdfViewerRoute.page, path: Routes.pdfViewer),
          AutoRoute(page: DynamicFormsRoute.page, path: Routes.dynamicForm),
          AutoRoute(page: AmcHomeRoute.page, path: Routes.amcHome),
          AutoRoute(
              page: AssessmentHomeRoute.page, path: Routes.assessmentHome),
          AutoRoute(
              page: AssessmentWorkHomeRoute.page,
              path: Routes.assessmentWorkHome),
          AutoRoute(
              page: AssessmentSelectFacilityRoute.page,
              path: Routes.assessmentSelectFacility),
          AutoRoute(
              page: AssessmentDraftRoute.page, path: Routes.assessmentDraft),
          AutoRoute(
              page: AssessmentDynamicFormRoute.page,
              path: Routes.assessmentDynamicForm),
          AutoRoute(
              page: AssessmentSubmissionSuccessRoute.page,
              path: Routes.assessmentSubmissionSuccess),
          AutoRoute(page: AmcReportHomeRoute.page, path: Routes.amcReportHome),
          AutoRoute(
              page: AmcSelectFacilityRoute.page,
              path: Routes.amcSelectFacility),
          AutoRoute(
              page: AmcDynamicFormRoute.page, path: Routes.amcDynamicForm),
          AutoRoute(page: AmcOtpRoute.page, path: Routes.amcOtp),
          AutoRoute(page: AmcDraftRoute.page, path: Routes.amcDraft),
          AutoRoute(page: AmcInboxRoute.page, path: Routes.amcInbox),
          AutoRoute(
              page: AmcMediaUploadRoute.page, path: Routes.amcMediaUpload),
          AutoRoute(
              page: AmcRejctionReasonsRoute.page,
              path: Routes.amcRejectionReasons),
          AutoRoute(
              page: InstallationImagesRoute.page,
              path: Routes.installationCompletionImages),
          AutoRoute(page: RoleSelectionRoute.page, path: Routes.roleSelection),
          AutoRoute(
              page: InstallationCompletionCertificateRoute.page,
              path: Routes.installationCompletionCertificate),
          AutoRoute(
              page: AssetHandoverDocumentRoute.page,
              path: Routes.assetHandoverDocument),
          AutoRoute(page: WarrantyCardRoute.page, path: Routes.warrantyCard)
        ])
      ];
}
