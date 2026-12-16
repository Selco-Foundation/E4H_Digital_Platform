// GENERATED CODE - DO NOT MODIFY BY HAND

// **************************************************************************
// AutoRouterGenerator
// **************************************************************************

// ignore_for_file: type=lint
// coverage:ignore-file

part of 'app_router.dart';

abstract class _$AppRouter extends RootStackRouter {
  // ignore: unused_element
  _$AppRouter({super.navigatorKey});

  @override
  final Map<String, PageFactory> pagesMap = {
    AddNewAssetRoute.name: (routeData) {
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: const AddNewAssetPage(),
      );
    },
    FieldAmcCodeRoute.name: (routeData) {
      final args = routeData.argsAs<FieldAmcCodeRouteArgs>();
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: AmcCodePage(
          key: args.key,
          visit: args.visit,
        ),
      );
    },
    AmcDraftRoute.name: (routeData) {
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: const AmcDraftPage(),
      );
    },
    AmcDynamicFormRoute.name: (routeData) {
      final args = routeData.argsAs<AmcDynamicFormRouteArgs>();
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: AmcDynamicFormPage(
          key: args.key,
          pageName: args.pageName,
          schemaName: args.schemaName,
          uniqueIdentifier: args.uniqueIdentifier,
          scheduledVisit: args.scheduledVisit,
          origin: args.origin,
        ),
      );
    },
    AmcHomeRoute.name: (routeData) {
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: const AmcHomePage(),
      );
    },
    AmcInboxRoute.name: (routeData) {
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: const AmcInboxPage(),
      );
    },
    AmcMediaUploadRoute.name: (routeData) {
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: const AmcMediaUploadPage(),
      );
    },
    AmcOtpRoute.name: (routeData) {
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: const AmcOtpPage(),
      );
    },
    FieldAmcPhotosRoute.name: (routeData) {
      final args = routeData.argsAs<FieldAmcPhotosRouteArgs>();
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: AmcPhotosPage(
          key: args.key,
          visit: args.visit,
        ),
      );
    },
    AmcRejctionReasonsRoute.name: (routeData) {
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: const AmcRejctionReasonsPage(),
      );
    },
    AmcReportHomeRoute.name: (routeData) {
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: const AmcReportHomePage(),
      );
    },
    FieldAmcReportRoute.name: (routeData) {
      final args = routeData.argsAs<FieldAmcReportRouteArgs>();
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: AmcReportHubPage(
          key: args.key,
          visit: args.visit,
        ),
      );
    },
    AmcSelectFacilityRoute.name: (routeData) {
      final args = routeData.argsAs<AmcSelectFacilityRouteArgs>(
          orElse: () => const AmcSelectFacilityRouteArgs());
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: AmcSelectFacilityPage(
          key: args.key,
          bookmarksOnly: args.bookmarksOnly,
        ),
      );
    },
    FieldAmcSendRoute.name: (routeData) {
      final args = routeData.argsAs<FieldAmcSendRouteArgs>();
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: AmcSendPage(
          key: args.key,
          visit: args.visit,
        ),
      );
    },
    FieldAmcSummaryRoute.name: (routeData) {
      final args = routeData.argsAs<FieldAmcSummaryRouteArgs>();
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: AmcSummaryPage(
          key: args.key,
          visit: args.visit,
        ),
      );
    },
    AssessmentDraftRoute.name: (routeData) {
      final args = routeData.argsAs<AssessmentDraftRouteArgs>(
          orElse: () => const AssessmentDraftRouteArgs());
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: AssessmentDraftPage(
          key: args.key,
          repository: args.repository,
          forms: args.forms,
        ),
      );
    },
    AssessmentDynamicFormRoute.name: (routeData) {
      final args = routeData.argsAs<AssessmentDynamicFormRouteArgs>();
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: AssessmentDynamicFormPage(
          key: args.key,
          facility: args.facility,
          assessmentMode: args.assessmentMode,
          onSubmissionSucceeded: args.onSubmissionSucceeded,
          draftRequest: args.draftRequest,
          draftFacilityDefaults: args.draftFacilityDefaults,
        ),
      );
    },
    AssessmentHomeRoute.name: (routeData) {
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: const AssessmentHomePage(),
      );
    },
    AssessmentSelectFacilityRoute.name: (routeData) {
      final args = routeData.argsAs<AssessmentSelectFacilityRouteArgs>();
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: AssessmentSelectFacilityPage(
          key: args.key,
          assessmentMode: args.assessmentMode,
          bookmarksOnly: args.bookmarksOnly,
        ),
      );
    },
    FieldAssessmentSentRoute.name: (routeData) {
      final args = routeData.argsAs<FieldAssessmentSentRouteArgs>(
          orElse: () => const FieldAssessmentSentRouteArgs());
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: AssessmentSentPage(
          key: args.key,
          facilityName: args.facilityName,
        ),
      );
    },
    AssessmentSubmissionSuccessRoute.name: (routeData) {
      final args = routeData.argsAs<AssessmentSubmissionSuccessRouteArgs>();
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: AssessmentSubmissionSuccessPage(
          key: args.key,
          schemaName: args.schemaName,
        ),
      );
    },
    AssessmentWorkHomeRoute.name: (routeData) {
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: const AssessmentWorkHomePage(),
      );
    },
    AssetCountRoute.name: (routeData) {
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: const AssetCountPage(),
      );
    },
    AssetHandoverDocumentRoute.name: (routeData) {
      final args = routeData.argsAs<AssetHandoverDocumentRouteArgs>();
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: AssetHandoverDocumentPage(
          key: args.key,
          origin: args.origin,
          activityFacilityId: args.activityFacilityId,
        ),
      );
    },
    AssetSummaryRoute.name: (routeData) {
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: const AssetSummaryPage(),
      );
    },
    AssetTypeDetailRoute.name: (routeData) {
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: const AssetTypeDetailPage(),
      );
    },
    AuthenticatedRouteWrapper.name: (routeData) {
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: const AuthenticatedScreenWrapper(),
      );
    },
    DataSaveSuccessRoute.name: (routeData) {
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: const DataSaveSuccessPage(),
      );
    },
    DigitScannerRoute.name: (routeData) {
      final args = routeData.argsAs<DigitScannerRouteArgs>(
          orElse: () => const DigitScannerRouteArgs());
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: DigitScannerPage(
          key: args.key,
          appLocalizations: args.appLocalizations,
          quantity: args.quantity,
          isGS1code: args.isGS1code,
          singleValue: args.singleValue,
          isEditEnabled: args.isEditEnabled,
          regex: args.regex,
          validations: args.validations,
          enableGalleryScan: args.enableGalleryScan,
        ),
      );
    },
    FieldDocumentStepRoute.name: (routeData) {
      final args = routeData.argsAs<FieldDocumentStepRouteArgs>();
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: DocumentStepPage(
          key: args.key,
          kind: args.kind,
          activityFacilityId: args.activityFacilityId,
          userType: args.userType,
          store: args.store,
          after: args.after,
        ),
      );
    },
    FieldDownloadReportsRoute.name: (routeData) {
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: const DownloadReportsPage(),
      );
    },
    DraftRoute.name: (routeData) {
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: const DraftPage(),
      );
    },
    DynamicFormsRoute.name: (routeData) {
      final args = routeData.argsAs<DynamicFormsRouteArgs>();
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: DynamicFormsPage(
          key: args.key,
          pageName: args.pageName,
          schemaName: args.schemaName,
          uniqueIdentifier: args.uniqueIdentifier,
          activityFacilityId: args.activityFacilityId,
          origin: args.origin,
          userType: args.userType,
        ),
      );
    },
    EnterOtpRoute.name: (routeData) {
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: const EnterOtpPage(),
      );
    },
    FieldAmcRoute.name: (routeData) {
      final queryParams = routeData.queryParams;
      final args = routeData.argsAs<FieldAmcRouteArgs>(
          orElse: () =>
              FieldAmcRouteArgs(initialTab: queryParams.optString('tab')));
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: FieldAmcPage(
          key: args.key,
          initialTab: args.initialTab,
        ),
      );
    },
    FieldAssessmentRoute.name: (routeData) {
      final queryParams = routeData.queryParams;
      final args = routeData.argsAs<FieldAssessmentRouteArgs>(
          orElse: () => FieldAssessmentRouteArgs(
              initialTab: queryParams.optString('tab')));
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: FieldAssessmentPage(
          key: args.key,
          initialTab: args.initialTab,
        ),
      );
    },
    FieldBookmarkedRoute.name: (routeData) {
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: const FieldBookmarkedPage(),
      );
    },
    FieldForgotPasswordRoute.name: (routeData) {
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: const FieldForgotPasswordPage(),
      );
    },
    FieldHelpRoute.name: (routeData) {
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: const FieldHelpPage(),
      );
    },
    FieldHomeRoute.name: (routeData) {
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: const FieldHomePage(),
      );
    },
    FieldInstallationsRoute.name: (routeData) {
      final queryParams = routeData.queryParams;
      final args = routeData.argsAs<FieldInstallationsRouteArgs>(
          orElse: () => FieldInstallationsRouteArgs(
              initialTab: queryParams.optString('tab')));
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: FieldInstallationsPage(
          key: args.key,
          initialTab: args.initialTab,
        ),
      );
    },
    FieldLegalRoute.name: (routeData) {
      final args = routeData.argsAs<FieldLegalRouteArgs>();
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: FieldLegalPage(
          key: args.key,
          kind: args.kind,
        ),
      );
    },
    FieldLoginRoute.name: (routeData) {
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: const FieldLoginPage(),
      );
    },
    FieldSplashRoute.name: (routeData) {
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: const FieldSplashPage(),
      );
    },
    ForgotPasswordRoute.name: (routeData) {
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: const ForgotPasswordPage(),
      );
    },
    FieldFormStepRoute.name: (routeData) {
      final args = routeData.argsAs<FieldFormStepRouteArgs>();
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: FormStepPage(
          key: args.key,
          form: args.form,
          activityFacilityId: args.activityFacilityId,
          userType: args.userType,
          next: args.next,
          backend: args.backend,
          navTab: args.navTab,
        ),
      );
    },
    HomeRoute.name: (routeData) {
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: const HomePage(),
      );
    },
    ImageViewerRoute.name: (routeData) {
      final args = routeData.argsAs<ImageViewerRouteArgs>();
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: ImageViewerPage(
          path: args.path,
          key: args.key,
        ),
      );
    },
    InboxAssetSummaryRoute.name: (routeData) {
      final args = routeData.argsAs<InboxAssetSummaryRouteArgs>(
          orElse: () => const InboxAssetSummaryRouteArgs());
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: InboxAssetSummaryPage(
          key: args.key,
          refresh: args.refresh,
        ),
      );
    },
    InboxRoute.name: (routeData) {
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: const InboxPage(),
      );
    },
    InstallationCompletionCertificateRoute.name: (routeData) {
      final args =
          routeData.argsAs<InstallationCompletionCertificateRouteArgs>();
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: InstallationCompletionCertificatePage(
          key: args.key,
          origin: args.origin,
          activityFacilityId: args.activityFacilityId,
        ),
      );
    },
    InstallationImagesRoute.name: (routeData) {
      final args = routeData.argsAs<InstallationImagesRouteArgs>();
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: InstallationImagesPage(
          key: args.key,
          origin: args.origin,
          activityFacilityId: args.activityFacilityId,
        ),
      );
    },
    InstallationReportRoute.name: (routeData) {
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: const InstallationReportPage(),
      );
    },
    LoginRoute.name: (routeData) {
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: const LoginPage(),
      );
    },
    MediaUploadRoute.name: (routeData) {
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: const MediaUploadPage(),
      );
    },
    OverallAssetSummaryRoute.name: (routeData) {
      final args = routeData.argsAs<OverallAssetSummaryRouteArgs>(
          orElse: () => const OverallAssetSummaryRouteArgs());
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: OverallAssetSummaryPage(
          key: args.key,
          refresh: args.refresh,
        ),
      );
    },
    PdfViewerRoute.name: (routeData) {
      final pathParams = routeData.inheritedPathParams;
      final args = routeData.argsAs<PdfViewerRouteArgs>(
          orElse: () => PdfViewerRouteArgs(path: pathParams.getString('path')));
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: PdfViewerPage(
          path: args.path,
          key: args.key,
        ),
      );
    },
    FieldPhotoStepRoute.name: (routeData) {
      final args = routeData.argsAs<FieldPhotoStepRouteArgs>();
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: PhotoStepPage(
          key: args.key,
          activityFacilityId: args.activityFacilityId,
          userType: args.userType,
          systemType: args.systemType,
          rectification: args.rectification,
          rejection: args.rejection,
          store: args.store,
        ),
      );
    },
    FieldReportHubRoute.name: (routeData) {
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: const ReportHubPage(),
      );
    },
    FieldReviewRoute.name: (routeData) {
      final args = routeData.argsAs<FieldReviewRouteArgs>(
          orElse: () => const FieldReviewRouteArgs());
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: ReviewPage(
          key: args.key,
          canEdit: args.canEdit,
        ),
      );
    },
    RoleSelectionRoute.name: (routeData) {
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: const RoleSelectionPage(),
      );
    },
    SelectAssetTypeRoute.name: (routeData) {
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: const SelectAssetTypePage(),
      );
    },
    SelectHealthFacilityRoute.name: (routeData) {
      final args = routeData.argsAs<SelectHealthFacilityRouteArgs>(
          orElse: () => const SelectHealthFacilityRouteArgs());
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: SelectHealthFacilityPage(
          key: args.key,
          bookmarksOnly: args.bookmarksOnly,
        ),
      );
    },
    FieldSendProgressRoute.name: (routeData) {
      final args = routeData.argsAs<FieldSendProgressRouteArgs>();
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: SendProgressPage(
          key: args.key,
          activityFacilityId: args.activityFacilityId,
          facilityId: args.facilityId,
          userType: args.userType,
        ),
      );
    },
    FieldSendStepRoute.name: (routeData) {
      final args = routeData.argsAs<FieldSendStepRouteArgs>();
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: SendStepPage(
          key: args.key,
          activityFacilityId: args.activityFacilityId,
          userType: args.userType,
          systemType: args.systemType,
          rectification: args.rectification,
          units: args.units,
          fixNotes: args.fixNotes,
          store: args.store,
        ),
      );
    },
    SetupNewPasswordRoute.name: (routeData) {
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: const SetupNewPasswordPage(),
      );
    },
    SpecificationRoute.name: (routeData) {
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: const SpecificationPage(),
      );
    },
    SubmitForApprovalRoute.name: (routeData) {
      final args = routeData.argsAs<SubmitForApprovalRouteArgs>(
          orElse: () => const SubmitForApprovalRouteArgs());
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: SubmitForApprovalPage(
          key: args.key,
          refresh: args.refresh,
        ),
      );
    },
    SubmittedSaveSuccessRoute.name: (routeData) {
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: const SubmittedSaveSuccessPage(),
      );
    },
    SyncLoadingRoute.name: (routeData) {
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: const SyncLoadingPage(),
      );
    },
    UnauthenticatedRouteWrapper.name: (routeData) {
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: const UnauthenticatedScreenWrapper(),
      );
    },
    FieldUnitStepRoute.name: (routeData) {
      final args = routeData.argsAs<FieldUnitStepRouteArgs>();
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: UnitStepPage(
          key: args.key,
          code: args.code,
          fixNotes: args.fixNotes,
        ),
      );
    },
    VideoPlayerRoute.name: (routeData) {
      final args = routeData.argsAs<VideoPlayerRouteArgs>();
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: VideoPlayerPage(
          path: args.path,
          key: args.key,
        ),
      );
    },
    WarrantyCardRoute.name: (routeData) {
      final args = routeData.argsAs<WarrantyCardRouteArgs>();
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: WarrantyCardPage(
          key: args.key,
          origin: args.origin,
          activityFacilityId: args.activityFacilityId,
        ),
      );
    },
    WelcomeRoute.name: (routeData) {
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: const WelcomePage(),
      );
    },
  };
}

/// generated route for
/// [AddNewAssetPage]
class AddNewAssetRoute extends PageRouteInfo<void> {
  const AddNewAssetRoute({List<PageRouteInfo>? children})
      : super(
          AddNewAssetRoute.name,
          initialChildren: children,
        );

  static const String name = 'AddNewAssetRoute';

  static const PageInfo<void> page = PageInfo<void>(name);
}

/// generated route for
/// [AmcCodePage]
class FieldAmcCodeRoute extends PageRouteInfo<FieldAmcCodeRouteArgs> {
  FieldAmcCodeRoute({
    Key? key,
    required ScheduledVisit visit,
    List<PageRouteInfo>? children,
  }) : super(
          FieldAmcCodeRoute.name,
          args: FieldAmcCodeRouteArgs(
            key: key,
            visit: visit,
          ),
          initialChildren: children,
        );

  static const String name = 'FieldAmcCodeRoute';

  static const PageInfo<FieldAmcCodeRouteArgs> page =
      PageInfo<FieldAmcCodeRouteArgs>(name);
}

class FieldAmcCodeRouteArgs {
  const FieldAmcCodeRouteArgs({
    this.key,
    required this.visit,
  });

  final Key? key;

  final ScheduledVisit visit;

  @override
  String toString() {
    return 'FieldAmcCodeRouteArgs{key: $key, visit: $visit}';
  }
}

/// generated route for
/// [AmcDraftPage]
class AmcDraftRoute extends PageRouteInfo<void> {
  const AmcDraftRoute({List<PageRouteInfo>? children})
      : super(
          AmcDraftRoute.name,
          initialChildren: children,
        );

  static const String name = 'AmcDraftRoute';

  static const PageInfo<void> page = PageInfo<void>(name);
}

/// generated route for
/// [AmcDynamicFormPage]
class AmcDynamicFormRoute extends PageRouteInfo<AmcDynamicFormRouteArgs> {
  AmcDynamicFormRoute({
    Key? key,
    required String pageName,
    String? schemaName,
    String? uniqueIdentifier,
    required ScheduledVisit scheduledVisit,
    required FormOrigin origin,
    List<PageRouteInfo>? children,
  }) : super(
          AmcDynamicFormRoute.name,
          args: AmcDynamicFormRouteArgs(
            key: key,
            pageName: pageName,
            schemaName: schemaName,
            uniqueIdentifier: uniqueIdentifier,
            scheduledVisit: scheduledVisit,
            origin: origin,
          ),
          rawPathParams: {'pageName': pageName},
          initialChildren: children,
        );

  static const String name = 'AmcDynamicFormRoute';

  static const PageInfo<AmcDynamicFormRouteArgs> page =
      PageInfo<AmcDynamicFormRouteArgs>(name);
}

class AmcDynamicFormRouteArgs {
  const AmcDynamicFormRouteArgs({
    this.key,
    required this.pageName,
    this.schemaName,
    this.uniqueIdentifier,
    required this.scheduledVisit,
    required this.origin,
  });

  final Key? key;

  final String pageName;

  final String? schemaName;

  final String? uniqueIdentifier;

  final ScheduledVisit scheduledVisit;

  final FormOrigin origin;

  @override
  String toString() {
    return 'AmcDynamicFormRouteArgs{key: $key, pageName: $pageName, schemaName: $schemaName, uniqueIdentifier: $uniqueIdentifier, scheduledVisit: $scheduledVisit, origin: $origin}';
  }
}

/// generated route for
/// [AmcHomePage]
class AmcHomeRoute extends PageRouteInfo<void> {
  const AmcHomeRoute({List<PageRouteInfo>? children})
      : super(
          AmcHomeRoute.name,
          initialChildren: children,
        );

  static const String name = 'AmcHomeRoute';

  static const PageInfo<void> page = PageInfo<void>(name);
}

/// generated route for
/// [AmcInboxPage]
class AmcInboxRoute extends PageRouteInfo<void> {
  const AmcInboxRoute({List<PageRouteInfo>? children})
      : super(
          AmcInboxRoute.name,
          initialChildren: children,
        );

  static const String name = 'AmcInboxRoute';

  static const PageInfo<void> page = PageInfo<void>(name);
}

/// generated route for
/// [AmcMediaUploadPage]
class AmcMediaUploadRoute extends PageRouteInfo<void> {
  const AmcMediaUploadRoute({List<PageRouteInfo>? children})
      : super(
          AmcMediaUploadRoute.name,
          initialChildren: children,
        );

  static const String name = 'AmcMediaUploadRoute';

  static const PageInfo<void> page = PageInfo<void>(name);
}

/// generated route for
/// [AmcOtpPage]
class AmcOtpRoute extends PageRouteInfo<void> {
  const AmcOtpRoute({List<PageRouteInfo>? children})
      : super(
          AmcOtpRoute.name,
          initialChildren: children,
        );

  static const String name = 'AmcOtpRoute';

  static const PageInfo<void> page = PageInfo<void>(name);
}

/// generated route for
/// [AmcPhotosPage]
class FieldAmcPhotosRoute extends PageRouteInfo<FieldAmcPhotosRouteArgs> {
  FieldAmcPhotosRoute({
    Key? key,
    required ScheduledVisit visit,
    List<PageRouteInfo>? children,
  }) : super(
          FieldAmcPhotosRoute.name,
          args: FieldAmcPhotosRouteArgs(
            key: key,
            visit: visit,
          ),
          initialChildren: children,
        );

  static const String name = 'FieldAmcPhotosRoute';

  static const PageInfo<FieldAmcPhotosRouteArgs> page =
      PageInfo<FieldAmcPhotosRouteArgs>(name);
}

class FieldAmcPhotosRouteArgs {
  const FieldAmcPhotosRouteArgs({
    this.key,
    required this.visit,
  });

  final Key? key;

  final ScheduledVisit visit;

  @override
  String toString() {
    return 'FieldAmcPhotosRouteArgs{key: $key, visit: $visit}';
  }
}

/// generated route for
/// [AmcRejctionReasonsPage]
class AmcRejctionReasonsRoute extends PageRouteInfo<void> {
  const AmcRejctionReasonsRoute({List<PageRouteInfo>? children})
      : super(
          AmcRejctionReasonsRoute.name,
          initialChildren: children,
        );

  static const String name = 'AmcRejctionReasonsRoute';

  static const PageInfo<void> page = PageInfo<void>(name);
}

/// generated route for
/// [AmcReportHomePage]
class AmcReportHomeRoute extends PageRouteInfo<void> {
  const AmcReportHomeRoute({List<PageRouteInfo>? children})
      : super(
          AmcReportHomeRoute.name,
          initialChildren: children,
        );

  static const String name = 'AmcReportHomeRoute';

  static const PageInfo<void> page = PageInfo<void>(name);
}

/// generated route for
/// [AmcReportHubPage]
class FieldAmcReportRoute extends PageRouteInfo<FieldAmcReportRouteArgs> {
  FieldAmcReportRoute({
    Key? key,
    required ScheduledVisit visit,
    List<PageRouteInfo>? children,
  }) : super(
          FieldAmcReportRoute.name,
          args: FieldAmcReportRouteArgs(
            key: key,
            visit: visit,
          ),
          initialChildren: children,
        );

  static const String name = 'FieldAmcReportRoute';

  static const PageInfo<FieldAmcReportRouteArgs> page =
      PageInfo<FieldAmcReportRouteArgs>(name);
}

class FieldAmcReportRouteArgs {
  const FieldAmcReportRouteArgs({
    this.key,
    required this.visit,
  });

  final Key? key;

  final ScheduledVisit visit;

  @override
  String toString() {
    return 'FieldAmcReportRouteArgs{key: $key, visit: $visit}';
  }
}

/// generated route for
/// [AmcSelectFacilityPage]
class AmcSelectFacilityRoute extends PageRouteInfo<AmcSelectFacilityRouteArgs> {
  AmcSelectFacilityRoute({
    Key? key,
    bool bookmarksOnly = false,
    List<PageRouteInfo>? children,
  }) : super(
          AmcSelectFacilityRoute.name,
          args: AmcSelectFacilityRouteArgs(
            key: key,
            bookmarksOnly: bookmarksOnly,
          ),
          initialChildren: children,
        );

  static const String name = 'AmcSelectFacilityRoute';

  static const PageInfo<AmcSelectFacilityRouteArgs> page =
      PageInfo<AmcSelectFacilityRouteArgs>(name);
}

class AmcSelectFacilityRouteArgs {
  const AmcSelectFacilityRouteArgs({
    this.key,
    this.bookmarksOnly = false,
  });

  final Key? key;

  final bool bookmarksOnly;

  @override
  String toString() {
    return 'AmcSelectFacilityRouteArgs{key: $key, bookmarksOnly: $bookmarksOnly}';
  }
}

/// generated route for
/// [AmcSendPage]
class FieldAmcSendRoute extends PageRouteInfo<FieldAmcSendRouteArgs> {
  FieldAmcSendRoute({
    Key? key,
    required ScheduledVisit visit,
    List<PageRouteInfo>? children,
  }) : super(
          FieldAmcSendRoute.name,
          args: FieldAmcSendRouteArgs(
            key: key,
            visit: visit,
          ),
          initialChildren: children,
        );

  static const String name = 'FieldAmcSendRoute';

  static const PageInfo<FieldAmcSendRouteArgs> page =
      PageInfo<FieldAmcSendRouteArgs>(name);
}

class FieldAmcSendRouteArgs {
  const FieldAmcSendRouteArgs({
    this.key,
    required this.visit,
  });

  final Key? key;

  final ScheduledVisit visit;

  @override
  String toString() {
    return 'FieldAmcSendRouteArgs{key: $key, visit: $visit}';
  }
}

/// generated route for
/// [AmcSummaryPage]
class FieldAmcSummaryRoute extends PageRouteInfo<FieldAmcSummaryRouteArgs> {
  FieldAmcSummaryRoute({
    Key? key,
    required ScheduledVisit visit,
    List<PageRouteInfo>? children,
  }) : super(
          FieldAmcSummaryRoute.name,
          args: FieldAmcSummaryRouteArgs(
            key: key,
            visit: visit,
          ),
          initialChildren: children,
        );

  static const String name = 'FieldAmcSummaryRoute';

  static const PageInfo<FieldAmcSummaryRouteArgs> page =
      PageInfo<FieldAmcSummaryRouteArgs>(name);
}

class FieldAmcSummaryRouteArgs {
  const FieldAmcSummaryRouteArgs({
    this.key,
    required this.visit,
  });

  final Key? key;

  final ScheduledVisit visit;

  @override
  String toString() {
    return 'FieldAmcSummaryRouteArgs{key: $key, visit: $visit}';
  }
}

/// generated route for
/// [AssessmentDraftPage]
class AssessmentDraftRoute extends PageRouteInfo<AssessmentDraftRouteArgs> {
  AssessmentDraftRoute({
    Key? key,
    AssessmentDraftRepository? repository,
    AssessmentFormRepository? forms,
    List<PageRouteInfo>? children,
  }) : super(
          AssessmentDraftRoute.name,
          args: AssessmentDraftRouteArgs(
            key: key,
            repository: repository,
            forms: forms,
          ),
          initialChildren: children,
        );

  static const String name = 'AssessmentDraftRoute';

  static const PageInfo<AssessmentDraftRouteArgs> page =
      PageInfo<AssessmentDraftRouteArgs>(name);
}

class AssessmentDraftRouteArgs {
  const AssessmentDraftRouteArgs({
    this.key,
    this.repository,
    this.forms,
  });

  final Key? key;

  final AssessmentDraftRepository? repository;

  final AssessmentFormRepository? forms;

  @override
  String toString() {
    return 'AssessmentDraftRouteArgs{key: $key, repository: $repository, forms: $forms}';
  }
}

/// generated route for
/// [AssessmentDynamicFormPage]
class AssessmentDynamicFormRoute
    extends PageRouteInfo<AssessmentDynamicFormRouteArgs> {
  AssessmentDynamicFormRoute({
    Key? key,
    required AssessmentQueueFacility facility,
    required AssessmentMode assessmentMode,
    required void Function() onSubmissionSucceeded,
    AssessmentSubmissionRequest? draftRequest,
    Map<String, dynamic>? draftFacilityDefaults,
    List<PageRouteInfo>? children,
  }) : super(
          AssessmentDynamicFormRoute.name,
          args: AssessmentDynamicFormRouteArgs(
            key: key,
            facility: facility,
            assessmentMode: assessmentMode,
            onSubmissionSucceeded: onSubmissionSucceeded,
            draftRequest: draftRequest,
            draftFacilityDefaults: draftFacilityDefaults,
          ),
          initialChildren: children,
        );

  static const String name = 'AssessmentDynamicFormRoute';

  static const PageInfo<AssessmentDynamicFormRouteArgs> page =
      PageInfo<AssessmentDynamicFormRouteArgs>(name);
}

class AssessmentDynamicFormRouteArgs {
  const AssessmentDynamicFormRouteArgs({
    this.key,
    required this.facility,
    required this.assessmentMode,
    required this.onSubmissionSucceeded,
    this.draftRequest,
    this.draftFacilityDefaults,
  });

  final Key? key;

  final AssessmentQueueFacility facility;

  final AssessmentMode assessmentMode;

  final void Function() onSubmissionSucceeded;

  final AssessmentSubmissionRequest? draftRequest;

  final Map<String, dynamic>? draftFacilityDefaults;

  @override
  String toString() {
    return 'AssessmentDynamicFormRouteArgs{key: $key, facility: $facility, assessmentMode: $assessmentMode, onSubmissionSucceeded: $onSubmissionSucceeded, draftRequest: $draftRequest, draftFacilityDefaults: $draftFacilityDefaults}';
  }
}

/// generated route for
/// [AssessmentHomePage]
class AssessmentHomeRoute extends PageRouteInfo<void> {
  const AssessmentHomeRoute({List<PageRouteInfo>? children})
      : super(
          AssessmentHomeRoute.name,
          initialChildren: children,
        );

  static const String name = 'AssessmentHomeRoute';

  static const PageInfo<void> page = PageInfo<void>(name);
}

/// generated route for
/// [AssessmentSelectFacilityPage]
class AssessmentSelectFacilityRoute
    extends PageRouteInfo<AssessmentSelectFacilityRouteArgs> {
  AssessmentSelectFacilityRoute({
    Key? key,
    required AssessmentMode assessmentMode,
    bool bookmarksOnly = false,
    List<PageRouteInfo>? children,
  }) : super(
          AssessmentSelectFacilityRoute.name,
          args: AssessmentSelectFacilityRouteArgs(
            key: key,
            assessmentMode: assessmentMode,
            bookmarksOnly: bookmarksOnly,
          ),
          initialChildren: children,
        );

  static const String name = 'AssessmentSelectFacilityRoute';

  static const PageInfo<AssessmentSelectFacilityRouteArgs> page =
      PageInfo<AssessmentSelectFacilityRouteArgs>(name);
}

class AssessmentSelectFacilityRouteArgs {
  const AssessmentSelectFacilityRouteArgs({
    this.key,
    required this.assessmentMode,
    this.bookmarksOnly = false,
  });

  final Key? key;

  final AssessmentMode assessmentMode;

  final bool bookmarksOnly;

  @override
  String toString() {
    return 'AssessmentSelectFacilityRouteArgs{key: $key, assessmentMode: $assessmentMode, bookmarksOnly: $bookmarksOnly}';
  }
}

/// generated route for
/// [AssessmentSentPage]
class FieldAssessmentSentRoute
    extends PageRouteInfo<FieldAssessmentSentRouteArgs> {
  FieldAssessmentSentRoute({
    Key? key,
    String facilityName = '',
    List<PageRouteInfo>? children,
  }) : super(
          FieldAssessmentSentRoute.name,
          args: FieldAssessmentSentRouteArgs(
            key: key,
            facilityName: facilityName,
          ),
          initialChildren: children,
        );

  static const String name = 'FieldAssessmentSentRoute';

  static const PageInfo<FieldAssessmentSentRouteArgs> page =
      PageInfo<FieldAssessmentSentRouteArgs>(name);
}

class FieldAssessmentSentRouteArgs {
  const FieldAssessmentSentRouteArgs({
    this.key,
    this.facilityName = '',
  });

  final Key? key;

  final String facilityName;

  @override
  String toString() {
    return 'FieldAssessmentSentRouteArgs{key: $key, facilityName: $facilityName}';
  }
}

/// generated route for
/// [AssessmentSubmissionSuccessPage]
class AssessmentSubmissionSuccessRoute
    extends PageRouteInfo<AssessmentSubmissionSuccessRouteArgs> {
  AssessmentSubmissionSuccessRoute({
    Key? key,
    required String schemaName,
    List<PageRouteInfo>? children,
  }) : super(
          AssessmentSubmissionSuccessRoute.name,
          args: AssessmentSubmissionSuccessRouteArgs(
            key: key,
            schemaName: schemaName,
          ),
          initialChildren: children,
        );

  static const String name = 'AssessmentSubmissionSuccessRoute';

  static const PageInfo<AssessmentSubmissionSuccessRouteArgs> page =
      PageInfo<AssessmentSubmissionSuccessRouteArgs>(name);
}

class AssessmentSubmissionSuccessRouteArgs {
  const AssessmentSubmissionSuccessRouteArgs({
    this.key,
    required this.schemaName,
  });

  final Key? key;

  final String schemaName;

  @override
  String toString() {
    return 'AssessmentSubmissionSuccessRouteArgs{key: $key, schemaName: $schemaName}';
  }
}

/// generated route for
/// [AssessmentWorkHomePage]
class AssessmentWorkHomeRoute extends PageRouteInfo<void> {
  const AssessmentWorkHomeRoute({List<PageRouteInfo>? children})
      : super(
          AssessmentWorkHomeRoute.name,
          initialChildren: children,
        );

  static const String name = 'AssessmentWorkHomeRoute';

  static const PageInfo<void> page = PageInfo<void>(name);
}

/// generated route for
/// [AssetCountPage]
class AssetCountRoute extends PageRouteInfo<void> {
  const AssetCountRoute({List<PageRouteInfo>? children})
      : super(
          AssetCountRoute.name,
          initialChildren: children,
        );

  static const String name = 'AssetCountRoute';

  static const PageInfo<void> page = PageInfo<void>(name);
}

/// generated route for
/// [AssetHandoverDocumentPage]
class AssetHandoverDocumentRoute
    extends PageRouteInfo<AssetHandoverDocumentRouteArgs> {
  AssetHandoverDocumentRoute({
    Key? key,
    required FormOrigin origin,
    required String activityFacilityId,
    List<PageRouteInfo>? children,
  }) : super(
          AssetHandoverDocumentRoute.name,
          args: AssetHandoverDocumentRouteArgs(
            key: key,
            origin: origin,
            activityFacilityId: activityFacilityId,
          ),
          initialChildren: children,
        );

  static const String name = 'AssetHandoverDocumentRoute';

  static const PageInfo<AssetHandoverDocumentRouteArgs> page =
      PageInfo<AssetHandoverDocumentRouteArgs>(name);
}

class AssetHandoverDocumentRouteArgs {
  const AssetHandoverDocumentRouteArgs({
    this.key,
    required this.origin,
    required this.activityFacilityId,
  });

  final Key? key;

  final FormOrigin origin;

  final String activityFacilityId;

  @override
  String toString() {
    return 'AssetHandoverDocumentRouteArgs{key: $key, origin: $origin, activityFacilityId: $activityFacilityId}';
  }
}

/// generated route for
/// [AssetSummaryPage]
class AssetSummaryRoute extends PageRouteInfo<void> {
  const AssetSummaryRoute({List<PageRouteInfo>? children})
      : super(
          AssetSummaryRoute.name,
          initialChildren: children,
        );

  static const String name = 'AssetSummaryRoute';

  static const PageInfo<void> page = PageInfo<void>(name);
}

/// generated route for
/// [AssetTypeDetailPage]
class AssetTypeDetailRoute extends PageRouteInfo<void> {
  const AssetTypeDetailRoute({List<PageRouteInfo>? children})
      : super(
          AssetTypeDetailRoute.name,
          initialChildren: children,
        );

  static const String name = 'AssetTypeDetailRoute';

  static const PageInfo<void> page = PageInfo<void>(name);
}

/// generated route for
/// [AuthenticatedScreenWrapper]
class AuthenticatedRouteWrapper extends PageRouteInfo<void> {
  const AuthenticatedRouteWrapper({List<PageRouteInfo>? children})
      : super(
          AuthenticatedRouteWrapper.name,
          initialChildren: children,
        );

  static const String name = 'AuthenticatedRouteWrapper';

  static const PageInfo<void> page = PageInfo<void>(name);
}

/// generated route for
/// [DataSaveSuccessPage]
class DataSaveSuccessRoute extends PageRouteInfo<void> {
  const DataSaveSuccessRoute({List<PageRouteInfo>? children})
      : super(
          DataSaveSuccessRoute.name,
          initialChildren: children,
        );

  static const String name = 'DataSaveSuccessRoute';

  static const PageInfo<void> page = PageInfo<void>(name);
}

/// generated route for
/// [DigitScannerPage]
class DigitScannerRoute extends PageRouteInfo<DigitScannerRouteArgs> {
  DigitScannerRoute({
    Key? key,
    ScannerLocalization? appLocalizations,
    int? quantity = 1,
    bool? isGS1code = false,
    bool? singleValue = true,
    bool isEditEnabled = false,
    String? regex,
    List<dynamic>? validations,
    bool enableGalleryScan = true,
    List<PageRouteInfo>? children,
  }) : super(
          DigitScannerRoute.name,
          args: DigitScannerRouteArgs(
            key: key,
            appLocalizations: appLocalizations,
            quantity: quantity,
            isGS1code: isGS1code,
            singleValue: singleValue,
            isEditEnabled: isEditEnabled,
            regex: regex,
            validations: validations,
            enableGalleryScan: enableGalleryScan,
          ),
          initialChildren: children,
        );

  static const String name = 'DigitScannerRoute';

  static const PageInfo<DigitScannerRouteArgs> page =
      PageInfo<DigitScannerRouteArgs>(name);
}

class DigitScannerRouteArgs {
  const DigitScannerRouteArgs({
    this.key,
    this.appLocalizations,
    this.quantity = 1,
    this.isGS1code = false,
    this.singleValue = true,
    this.isEditEnabled = false,
    this.regex,
    this.validations,
    this.enableGalleryScan = true,
  });

  final Key? key;

  final ScannerLocalization? appLocalizations;

  final int? quantity;

  final bool? isGS1code;

  final bool? singleValue;

  final bool isEditEnabled;

  final String? regex;

  final List<dynamic>? validations;

  final bool enableGalleryScan;

  @override
  String toString() {
    return 'DigitScannerRouteArgs{key: $key, appLocalizations: $appLocalizations, quantity: $quantity, isGS1code: $isGS1code, singleValue: $singleValue, isEditEnabled: $isEditEnabled, regex: $regex, validations: $validations, enableGalleryScan: $enableGalleryScan}';
  }
}

/// generated route for
/// [DocumentStepPage]
class FieldDocumentStepRoute extends PageRouteInfo<FieldDocumentStepRouteArgs> {
  FieldDocumentStepRoute({
    Key? key,
    required ReportDocument kind,
    required String activityFacilityId,
    required String userType,
    DocumentStore? store,
    PageRouteInfo<dynamic>? after,
    List<PageRouteInfo>? children,
  }) : super(
          FieldDocumentStepRoute.name,
          args: FieldDocumentStepRouteArgs(
            key: key,
            kind: kind,
            activityFacilityId: activityFacilityId,
            userType: userType,
            store: store,
            after: after,
          ),
          initialChildren: children,
        );

  static const String name = 'FieldDocumentStepRoute';

  static const PageInfo<FieldDocumentStepRouteArgs> page =
      PageInfo<FieldDocumentStepRouteArgs>(name);
}

class FieldDocumentStepRouteArgs {
  const FieldDocumentStepRouteArgs({
    this.key,
    required this.kind,
    required this.activityFacilityId,
    required this.userType,
    this.store,
    this.after,
  });

  final Key? key;

  final ReportDocument kind;

  final String activityFacilityId;

  final String userType;

  final DocumentStore? store;

  final PageRouteInfo<dynamic>? after;

  @override
  String toString() {
    return 'FieldDocumentStepRouteArgs{key: $key, kind: $kind, activityFacilityId: $activityFacilityId, userType: $userType, store: $store, after: $after}';
  }
}

/// generated route for
/// [DownloadReportsPage]
class FieldDownloadReportsRoute extends PageRouteInfo<void> {
  const FieldDownloadReportsRoute({List<PageRouteInfo>? children})
      : super(
          FieldDownloadReportsRoute.name,
          initialChildren: children,
        );

  static const String name = 'FieldDownloadReportsRoute';

  static const PageInfo<void> page = PageInfo<void>(name);
}

/// generated route for
/// [DraftPage]
class DraftRoute extends PageRouteInfo<void> {
  const DraftRoute({List<PageRouteInfo>? children})
      : super(
          DraftRoute.name,
          initialChildren: children,
        );

  static const String name = 'DraftRoute';

  static const PageInfo<void> page = PageInfo<void>(name);
}

/// generated route for
/// [DynamicFormsPage]
class DynamicFormsRoute extends PageRouteInfo<DynamicFormsRouteArgs> {
  DynamicFormsRoute({
    Key? key,
    required String pageName,
    String? schemaName,
    String? uniqueIdentifier,
    required String activityFacilityId,
    required FormOrigin origin,
    required String userType,
    List<PageRouteInfo>? children,
  }) : super(
          DynamicFormsRoute.name,
          args: DynamicFormsRouteArgs(
            key: key,
            pageName: pageName,
            schemaName: schemaName,
            uniqueIdentifier: uniqueIdentifier,
            activityFacilityId: activityFacilityId,
            origin: origin,
            userType: userType,
          ),
          rawPathParams: {'pageName': pageName},
          initialChildren: children,
        );

  static const String name = 'DynamicFormsRoute';

  static const PageInfo<DynamicFormsRouteArgs> page =
      PageInfo<DynamicFormsRouteArgs>(name);
}

class DynamicFormsRouteArgs {
  const DynamicFormsRouteArgs({
    this.key,
    required this.pageName,
    this.schemaName,
    this.uniqueIdentifier,
    required this.activityFacilityId,
    required this.origin,
    required this.userType,
  });

  final Key? key;

  final String pageName;

  final String? schemaName;

  final String? uniqueIdentifier;

  final String activityFacilityId;

  final FormOrigin origin;

  final String userType;

  @override
  String toString() {
    return 'DynamicFormsRouteArgs{key: $key, pageName: $pageName, schemaName: $schemaName, uniqueIdentifier: $uniqueIdentifier, activityFacilityId: $activityFacilityId, origin: $origin, userType: $userType}';
  }
}

/// generated route for
/// [EnterOtpPage]
class EnterOtpRoute extends PageRouteInfo<void> {
  const EnterOtpRoute({List<PageRouteInfo>? children})
      : super(
          EnterOtpRoute.name,
          initialChildren: children,
        );

  static const String name = 'EnterOtpRoute';

  static const PageInfo<void> page = PageInfo<void>(name);
}

/// generated route for
/// [FieldAmcPage]
class FieldAmcRoute extends PageRouteInfo<FieldAmcRouteArgs> {
  FieldAmcRoute({
    Key? key,
    String? initialTab,
    List<PageRouteInfo>? children,
  }) : super(
          FieldAmcRoute.name,
          args: FieldAmcRouteArgs(
            key: key,
            initialTab: initialTab,
          ),
          rawQueryParams: {'tab': initialTab},
          initialChildren: children,
        );

  static const String name = 'FieldAmcRoute';

  static const PageInfo<FieldAmcRouteArgs> page =
      PageInfo<FieldAmcRouteArgs>(name);
}

class FieldAmcRouteArgs {
  const FieldAmcRouteArgs({
    this.key,
    this.initialTab,
  });

  final Key? key;

  final String? initialTab;

  @override
  String toString() {
    return 'FieldAmcRouteArgs{key: $key, initialTab: $initialTab}';
  }
}

/// generated route for
/// [FieldAssessmentPage]
class FieldAssessmentRoute extends PageRouteInfo<FieldAssessmentRouteArgs> {
  FieldAssessmentRoute({
    Key? key,
    String? initialTab,
    List<PageRouteInfo>? children,
  }) : super(
          FieldAssessmentRoute.name,
          args: FieldAssessmentRouteArgs(
            key: key,
            initialTab: initialTab,
          ),
          rawQueryParams: {'tab': initialTab},
          initialChildren: children,
        );

  static const String name = 'FieldAssessmentRoute';

  static const PageInfo<FieldAssessmentRouteArgs> page =
      PageInfo<FieldAssessmentRouteArgs>(name);
}

class FieldAssessmentRouteArgs {
  const FieldAssessmentRouteArgs({
    this.key,
    this.initialTab,
  });

  final Key? key;

  final String? initialTab;

  @override
  String toString() {
    return 'FieldAssessmentRouteArgs{key: $key, initialTab: $initialTab}';
  }
}

/// generated route for
/// [FieldBookmarkedPage]
class FieldBookmarkedRoute extends PageRouteInfo<void> {
  const FieldBookmarkedRoute({List<PageRouteInfo>? children})
      : super(
          FieldBookmarkedRoute.name,
          initialChildren: children,
        );

  static const String name = 'FieldBookmarkedRoute';

  static const PageInfo<void> page = PageInfo<void>(name);
}

/// generated route for
/// [FieldForgotPasswordPage]
class FieldForgotPasswordRoute extends PageRouteInfo<void> {
  const FieldForgotPasswordRoute({List<PageRouteInfo>? children})
      : super(
          FieldForgotPasswordRoute.name,
          initialChildren: children,
        );

  static const String name = 'FieldForgotPasswordRoute';

  static const PageInfo<void> page = PageInfo<void>(name);
}

/// generated route for
/// [FieldHelpPage]
class FieldHelpRoute extends PageRouteInfo<void> {
  const FieldHelpRoute({List<PageRouteInfo>? children})
      : super(
          FieldHelpRoute.name,
          initialChildren: children,
        );

  static const String name = 'FieldHelpRoute';

  static const PageInfo<void> page = PageInfo<void>(name);
}

/// generated route for
/// [FieldHomePage]
class FieldHomeRoute extends PageRouteInfo<void> {
  const FieldHomeRoute({List<PageRouteInfo>? children})
      : super(
          FieldHomeRoute.name,
          initialChildren: children,
        );

  static const String name = 'FieldHomeRoute';

  static const PageInfo<void> page = PageInfo<void>(name);
}

/// generated route for
/// [FieldInstallationsPage]
class FieldInstallationsRoute
    extends PageRouteInfo<FieldInstallationsRouteArgs> {
  FieldInstallationsRoute({
    Key? key,
    String? initialTab,
    List<PageRouteInfo>? children,
  }) : super(
          FieldInstallationsRoute.name,
          args: FieldInstallationsRouteArgs(
            key: key,
            initialTab: initialTab,
          ),
          rawQueryParams: {'tab': initialTab},
          initialChildren: children,
        );

  static const String name = 'FieldInstallationsRoute';

  static const PageInfo<FieldInstallationsRouteArgs> page =
      PageInfo<FieldInstallationsRouteArgs>(name);
}

class FieldInstallationsRouteArgs {
  const FieldInstallationsRouteArgs({
    this.key,
    this.initialTab,
  });

  final Key? key;

  final String? initialTab;

  @override
  String toString() {
    return 'FieldInstallationsRouteArgs{key: $key, initialTab: $initialTab}';
  }
}

/// generated route for
/// [FieldLegalPage]
class FieldLegalRoute extends PageRouteInfo<FieldLegalRouteArgs> {
  FieldLegalRoute({
    Key? key,
    required LegalKind kind,
    List<PageRouteInfo>? children,
  }) : super(
          FieldLegalRoute.name,
          args: FieldLegalRouteArgs(
            key: key,
            kind: kind,
          ),
          initialChildren: children,
        );

  static const String name = 'FieldLegalRoute';

  static const PageInfo<FieldLegalRouteArgs> page =
      PageInfo<FieldLegalRouteArgs>(name);
}

class FieldLegalRouteArgs {
  const FieldLegalRouteArgs({
    this.key,
    required this.kind,
  });

  final Key? key;

  final LegalKind kind;

  @override
  String toString() {
    return 'FieldLegalRouteArgs{key: $key, kind: $kind}';
  }
}

/// generated route for
/// [FieldLoginPage]
class FieldLoginRoute extends PageRouteInfo<void> {
  const FieldLoginRoute({List<PageRouteInfo>? children})
      : super(
          FieldLoginRoute.name,
          initialChildren: children,
        );

  static const String name = 'FieldLoginRoute';

  static const PageInfo<void> page = PageInfo<void>(name);
}

/// generated route for
/// [FieldSplashPage]
class FieldSplashRoute extends PageRouteInfo<void> {
  const FieldSplashRoute({List<PageRouteInfo>? children})
      : super(
          FieldSplashRoute.name,
          initialChildren: children,
        );

  static const String name = 'FieldSplashRoute';

  static const PageInfo<void> page = PageInfo<void>(name);
}

/// generated route for
/// [ForgotPasswordPage]
class ForgotPasswordRoute extends PageRouteInfo<void> {
  const ForgotPasswordRoute({List<PageRouteInfo>? children})
      : super(
          ForgotPasswordRoute.name,
          initialChildren: children,
        );

  static const String name = 'ForgotPasswordRoute';

  static const PageInfo<void> page = PageInfo<void>(name);
}

/// generated route for
/// [FormStepPage]
class FieldFormStepRoute extends PageRouteInfo<FieldFormStepRouteArgs> {
  FieldFormStepRoute({
    Key? key,
    required FormStepRef form,
    required String activityFacilityId,
    required String userType,
    List<FormStepRef> next = const [],
    FormBackend? backend,
    AppNavTab? navTab = AppNavTab.installations,
    List<PageRouteInfo>? children,
  }) : super(
          FieldFormStepRoute.name,
          args: FieldFormStepRouteArgs(
            key: key,
            form: form,
            activityFacilityId: activityFacilityId,
            userType: userType,
            next: next,
            backend: backend,
            navTab: navTab,
          ),
          initialChildren: children,
        );

  static const String name = 'FieldFormStepRoute';

  static const PageInfo<FieldFormStepRouteArgs> page =
      PageInfo<FieldFormStepRouteArgs>(name);
}

class FieldFormStepRouteArgs {
  const FieldFormStepRouteArgs({
    this.key,
    required this.form,
    required this.activityFacilityId,
    required this.userType,
    this.next = const [],
    this.backend,
    this.navTab = AppNavTab.installations,
  });

  final Key? key;

  final FormStepRef form;

  final String activityFacilityId;

  final String userType;

  final List<FormStepRef> next;

  final FormBackend? backend;

  final AppNavTab? navTab;

  @override
  String toString() {
    return 'FieldFormStepRouteArgs{key: $key, form: $form, activityFacilityId: $activityFacilityId, userType: $userType, next: $next, backend: $backend, navTab: $navTab}';
  }
}

/// generated route for
/// [HomePage]
class HomeRoute extends PageRouteInfo<void> {
  const HomeRoute({List<PageRouteInfo>? children})
      : super(
          HomeRoute.name,
          initialChildren: children,
        );

  static const String name = 'HomeRoute';

  static const PageInfo<void> page = PageInfo<void>(name);
}

/// generated route for
/// [ImageViewerPage]
class ImageViewerRoute extends PageRouteInfo<ImageViewerRouteArgs> {
  ImageViewerRoute({
    required String path,
    Key? key,
    List<PageRouteInfo>? children,
  }) : super(
          ImageViewerRoute.name,
          args: ImageViewerRouteArgs(
            path: path,
            key: key,
          ),
          initialChildren: children,
        );

  static const String name = 'ImageViewerRoute';

  static const PageInfo<ImageViewerRouteArgs> page =
      PageInfo<ImageViewerRouteArgs>(name);
}

class ImageViewerRouteArgs {
  const ImageViewerRouteArgs({
    required this.path,
    this.key,
  });

  final String path;

  final Key? key;

  @override
  String toString() {
    return 'ImageViewerRouteArgs{path: $path, key: $key}';
  }
}

/// generated route for
/// [InboxAssetSummaryPage]
class InboxAssetSummaryRoute extends PageRouteInfo<InboxAssetSummaryRouteArgs> {
  InboxAssetSummaryRoute({
    Key? key,
    int? refresh,
    List<PageRouteInfo>? children,
  }) : super(
          InboxAssetSummaryRoute.name,
          args: InboxAssetSummaryRouteArgs(
            key: key,
            refresh: refresh,
          ),
          initialChildren: children,
        );

  static const String name = 'InboxAssetSummaryRoute';

  static const PageInfo<InboxAssetSummaryRouteArgs> page =
      PageInfo<InboxAssetSummaryRouteArgs>(name);
}

class InboxAssetSummaryRouteArgs {
  const InboxAssetSummaryRouteArgs({
    this.key,
    this.refresh,
  });

  final Key? key;

  final int? refresh;

  @override
  String toString() {
    return 'InboxAssetSummaryRouteArgs{key: $key, refresh: $refresh}';
  }
}

/// generated route for
/// [InboxPage]
class InboxRoute extends PageRouteInfo<void> {
  const InboxRoute({List<PageRouteInfo>? children})
      : super(
          InboxRoute.name,
          initialChildren: children,
        );

  static const String name = 'InboxRoute';

  static const PageInfo<void> page = PageInfo<void>(name);
}

/// generated route for
/// [InstallationCompletionCertificatePage]
class InstallationCompletionCertificateRoute
    extends PageRouteInfo<InstallationCompletionCertificateRouteArgs> {
  InstallationCompletionCertificateRoute({
    Key? key,
    required FormOrigin origin,
    required String activityFacilityId,
    List<PageRouteInfo>? children,
  }) : super(
          InstallationCompletionCertificateRoute.name,
          args: InstallationCompletionCertificateRouteArgs(
            key: key,
            origin: origin,
            activityFacilityId: activityFacilityId,
          ),
          initialChildren: children,
        );

  static const String name = 'InstallationCompletionCertificateRoute';

  static const PageInfo<InstallationCompletionCertificateRouteArgs> page =
      PageInfo<InstallationCompletionCertificateRouteArgs>(name);
}

class InstallationCompletionCertificateRouteArgs {
  const InstallationCompletionCertificateRouteArgs({
    this.key,
    required this.origin,
    required this.activityFacilityId,
  });

  final Key? key;

  final FormOrigin origin;

  final String activityFacilityId;

  @override
  String toString() {
    return 'InstallationCompletionCertificateRouteArgs{key: $key, origin: $origin, activityFacilityId: $activityFacilityId}';
  }
}

/// generated route for
/// [InstallationImagesPage]
class InstallationImagesRoute
    extends PageRouteInfo<InstallationImagesRouteArgs> {
  InstallationImagesRoute({
    Key? key,
    required FormOrigin origin,
    required String activityFacilityId,
    List<PageRouteInfo>? children,
  }) : super(
          InstallationImagesRoute.name,
          args: InstallationImagesRouteArgs(
            key: key,
            origin: origin,
            activityFacilityId: activityFacilityId,
          ),
          initialChildren: children,
        );

  static const String name = 'InstallationImagesRoute';

  static const PageInfo<InstallationImagesRouteArgs> page =
      PageInfo<InstallationImagesRouteArgs>(name);
}

class InstallationImagesRouteArgs {
  const InstallationImagesRouteArgs({
    this.key,
    required this.origin,
    required this.activityFacilityId,
  });

  final Key? key;

  final FormOrigin origin;

  final String activityFacilityId;

  @override
  String toString() {
    return 'InstallationImagesRouteArgs{key: $key, origin: $origin, activityFacilityId: $activityFacilityId}';
  }
}

/// generated route for
/// [InstallationReportPage]
class InstallationReportRoute extends PageRouteInfo<void> {
  const InstallationReportRoute({List<PageRouteInfo>? children})
      : super(
          InstallationReportRoute.name,
          initialChildren: children,
        );

  static const String name = 'InstallationReportRoute';

  static const PageInfo<void> page = PageInfo<void>(name);
}

/// generated route for
/// [LoginPage]
class LoginRoute extends PageRouteInfo<void> {
  const LoginRoute({List<PageRouteInfo>? children})
      : super(
          LoginRoute.name,
          initialChildren: children,
        );

  static const String name = 'LoginRoute';

  static const PageInfo<void> page = PageInfo<void>(name);
}

/// generated route for
/// [MediaUploadPage]
class MediaUploadRoute extends PageRouteInfo<void> {
  const MediaUploadRoute({List<PageRouteInfo>? children})
      : super(
          MediaUploadRoute.name,
          initialChildren: children,
        );

  static const String name = 'MediaUploadRoute';

  static const PageInfo<void> page = PageInfo<void>(name);
}

/// generated route for
/// [OverallAssetSummaryPage]
class OverallAssetSummaryRoute
    extends PageRouteInfo<OverallAssetSummaryRouteArgs> {
  OverallAssetSummaryRoute({
    Key? key,
    int? refresh,
    List<PageRouteInfo>? children,
  }) : super(
          OverallAssetSummaryRoute.name,
          args: OverallAssetSummaryRouteArgs(
            key: key,
            refresh: refresh,
          ),
          initialChildren: children,
        );

  static const String name = 'OverallAssetSummaryRoute';

  static const PageInfo<OverallAssetSummaryRouteArgs> page =
      PageInfo<OverallAssetSummaryRouteArgs>(name);
}

class OverallAssetSummaryRouteArgs {
  const OverallAssetSummaryRouteArgs({
    this.key,
    this.refresh,
  });

  final Key? key;

  final int? refresh;

  @override
  String toString() {
    return 'OverallAssetSummaryRouteArgs{key: $key, refresh: $refresh}';
  }
}

/// generated route for
/// [PdfViewerPage]
class PdfViewerRoute extends PageRouteInfo<PdfViewerRouteArgs> {
  PdfViewerRoute({
    required String path,
    Key? key,
    List<PageRouteInfo>? children,
  }) : super(
          PdfViewerRoute.name,
          args: PdfViewerRouteArgs(
            path: path,
            key: key,
          ),
          rawPathParams: {'path': path},
          initialChildren: children,
        );

  static const String name = 'PdfViewerRoute';

  static const PageInfo<PdfViewerRouteArgs> page =
      PageInfo<PdfViewerRouteArgs>(name);
}

class PdfViewerRouteArgs {
  const PdfViewerRouteArgs({
    required this.path,
    this.key,
  });

  final String path;

  final Key? key;

  @override
  String toString() {
    return 'PdfViewerRouteArgs{path: $path, key: $key}';
  }
}

/// generated route for
/// [PhotoStepPage]
class FieldPhotoStepRoute extends PageRouteInfo<FieldPhotoStepRouteArgs> {
  FieldPhotoStepRoute({
    Key? key,
    required String activityFacilityId,
    required String userType,
    required String systemType,
    bool rectification = false,
    ReportRejection? rejection,
    PhotoStore? store,
    List<PageRouteInfo>? children,
  }) : super(
          FieldPhotoStepRoute.name,
          args: FieldPhotoStepRouteArgs(
            key: key,
            activityFacilityId: activityFacilityId,
            userType: userType,
            systemType: systemType,
            rectification: rectification,
            rejection: rejection,
            store: store,
          ),
          initialChildren: children,
        );

  static const String name = 'FieldPhotoStepRoute';

  static const PageInfo<FieldPhotoStepRouteArgs> page =
      PageInfo<FieldPhotoStepRouteArgs>(name);
}

class FieldPhotoStepRouteArgs {
  const FieldPhotoStepRouteArgs({
    this.key,
    required this.activityFacilityId,
    required this.userType,
    required this.systemType,
    this.rectification = false,
    this.rejection,
    this.store,
  });

  final Key? key;

  final String activityFacilityId;

  final String userType;

  final String systemType;

  final bool rectification;

  final ReportRejection? rejection;

  final PhotoStore? store;

  @override
  String toString() {
    return 'FieldPhotoStepRouteArgs{key: $key, activityFacilityId: $activityFacilityId, userType: $userType, systemType: $systemType, rectification: $rectification, rejection: $rejection, store: $store}';
  }
}

/// generated route for
/// [ReportHubPage]
class FieldReportHubRoute extends PageRouteInfo<void> {
  const FieldReportHubRoute({List<PageRouteInfo>? children})
      : super(
          FieldReportHubRoute.name,
          initialChildren: children,
        );

  static const String name = 'FieldReportHubRoute';

  static const PageInfo<void> page = PageInfo<void>(name);
}

/// generated route for
/// [ReviewPage]
class FieldReviewRoute extends PageRouteInfo<FieldReviewRouteArgs> {
  FieldReviewRoute({
    Key? key,
    bool canEdit = true,
    List<PageRouteInfo>? children,
  }) : super(
          FieldReviewRoute.name,
          args: FieldReviewRouteArgs(
            key: key,
            canEdit: canEdit,
          ),
          initialChildren: children,
        );

  static const String name = 'FieldReviewRoute';

  static const PageInfo<FieldReviewRouteArgs> page =
      PageInfo<FieldReviewRouteArgs>(name);
}

class FieldReviewRouteArgs {
  const FieldReviewRouteArgs({
    this.key,
    this.canEdit = true,
  });

  final Key? key;

  final bool canEdit;

  @override
  String toString() {
    return 'FieldReviewRouteArgs{key: $key, canEdit: $canEdit}';
  }
}

/// generated route for
/// [RoleSelectionPage]
class RoleSelectionRoute extends PageRouteInfo<void> {
  const RoleSelectionRoute({List<PageRouteInfo>? children})
      : super(
          RoleSelectionRoute.name,
          initialChildren: children,
        );

  static const String name = 'RoleSelectionRoute';

  static const PageInfo<void> page = PageInfo<void>(name);
}

/// generated route for
/// [SelectAssetTypePage]
class SelectAssetTypeRoute extends PageRouteInfo<void> {
  const SelectAssetTypeRoute({List<PageRouteInfo>? children})
      : super(
          SelectAssetTypeRoute.name,
          initialChildren: children,
        );

  static const String name = 'SelectAssetTypeRoute';

  static const PageInfo<void> page = PageInfo<void>(name);
}

/// generated route for
/// [SelectHealthFacilityPage]
class SelectHealthFacilityRoute
    extends PageRouteInfo<SelectHealthFacilityRouteArgs> {
  SelectHealthFacilityRoute({
    Key? key,
    bool bookmarksOnly = false,
    List<PageRouteInfo>? children,
  }) : super(
          SelectHealthFacilityRoute.name,
          args: SelectHealthFacilityRouteArgs(
            key: key,
            bookmarksOnly: bookmarksOnly,
          ),
          initialChildren: children,
        );

  static const String name = 'SelectHealthFacilityRoute';

  static const PageInfo<SelectHealthFacilityRouteArgs> page =
      PageInfo<SelectHealthFacilityRouteArgs>(name);
}

class SelectHealthFacilityRouteArgs {
  const SelectHealthFacilityRouteArgs({
    this.key,
    this.bookmarksOnly = false,
  });

  final Key? key;

  final bool bookmarksOnly;

  @override
  String toString() {
    return 'SelectHealthFacilityRouteArgs{key: $key, bookmarksOnly: $bookmarksOnly}';
  }
}

/// generated route for
/// [SendProgressPage]
class FieldSendProgressRoute extends PageRouteInfo<FieldSendProgressRouteArgs> {
  FieldSendProgressRoute({
    Key? key,
    required String activityFacilityId,
    required String facilityId,
    required String userType,
    List<PageRouteInfo>? children,
  }) : super(
          FieldSendProgressRoute.name,
          args: FieldSendProgressRouteArgs(
            key: key,
            activityFacilityId: activityFacilityId,
            facilityId: facilityId,
            userType: userType,
          ),
          initialChildren: children,
        );

  static const String name = 'FieldSendProgressRoute';

  static const PageInfo<FieldSendProgressRouteArgs> page =
      PageInfo<FieldSendProgressRouteArgs>(name);
}

class FieldSendProgressRouteArgs {
  const FieldSendProgressRouteArgs({
    this.key,
    required this.activityFacilityId,
    required this.facilityId,
    required this.userType,
  });

  final Key? key;

  final String activityFacilityId;

  final String facilityId;

  final String userType;

  @override
  String toString() {
    return 'FieldSendProgressRouteArgs{key: $key, activityFacilityId: $activityFacilityId, facilityId: $facilityId, userType: $userType}';
  }
}

/// generated route for
/// [SendStepPage]
class FieldSendStepRoute extends PageRouteInfo<FieldSendStepRouteArgs> {
  FieldSendStepRoute({
    Key? key,
    required String activityFacilityId,
    required String userType,
    required String systemType,
    bool rectification = false,
    List<SendUnitStep> units = const [],
    List<ReviewerNote>? fixNotes,
    SendStore? store,
    List<PageRouteInfo>? children,
  }) : super(
          FieldSendStepRoute.name,
          args: FieldSendStepRouteArgs(
            key: key,
            activityFacilityId: activityFacilityId,
            userType: userType,
            systemType: systemType,
            rectification: rectification,
            units: units,
            fixNotes: fixNotes,
            store: store,
          ),
          initialChildren: children,
        );

  static const String name = 'FieldSendStepRoute';

  static const PageInfo<FieldSendStepRouteArgs> page =
      PageInfo<FieldSendStepRouteArgs>(name);
}

class FieldSendStepRouteArgs {
  const FieldSendStepRouteArgs({
    this.key,
    required this.activityFacilityId,
    required this.userType,
    required this.systemType,
    this.rectification = false,
    this.units = const [],
    this.fixNotes,
    this.store,
  });

  final Key? key;

  final String activityFacilityId;

  final String userType;

  final String systemType;

  final bool rectification;

  final List<SendUnitStep> units;

  final List<ReviewerNote>? fixNotes;

  final SendStore? store;

  @override
  String toString() {
    return 'FieldSendStepRouteArgs{key: $key, activityFacilityId: $activityFacilityId, userType: $userType, systemType: $systemType, rectification: $rectification, units: $units, fixNotes: $fixNotes, store: $store}';
  }
}

/// generated route for
/// [SetupNewPasswordPage]
class SetupNewPasswordRoute extends PageRouteInfo<void> {
  const SetupNewPasswordRoute({List<PageRouteInfo>? children})
      : super(
          SetupNewPasswordRoute.name,
          initialChildren: children,
        );

  static const String name = 'SetupNewPasswordRoute';

  static const PageInfo<void> page = PageInfo<void>(name);
}

/// generated route for
/// [SpecificationPage]
class SpecificationRoute extends PageRouteInfo<void> {
  const SpecificationRoute({List<PageRouteInfo>? children})
      : super(
          SpecificationRoute.name,
          initialChildren: children,
        );

  static const String name = 'SpecificationRoute';

  static const PageInfo<void> page = PageInfo<void>(name);
}

/// generated route for
/// [SubmitForApprovalPage]
class SubmitForApprovalRoute extends PageRouteInfo<SubmitForApprovalRouteArgs> {
  SubmitForApprovalRoute({
    Key? key,
    int? refresh,
    List<PageRouteInfo>? children,
  }) : super(
          SubmitForApprovalRoute.name,
          args: SubmitForApprovalRouteArgs(
            key: key,
            refresh: refresh,
          ),
          initialChildren: children,
        );

  static const String name = 'SubmitForApprovalRoute';

  static const PageInfo<SubmitForApprovalRouteArgs> page =
      PageInfo<SubmitForApprovalRouteArgs>(name);
}

class SubmitForApprovalRouteArgs {
  const SubmitForApprovalRouteArgs({
    this.key,
    this.refresh,
  });

  final Key? key;

  final int? refresh;

  @override
  String toString() {
    return 'SubmitForApprovalRouteArgs{key: $key, refresh: $refresh}';
  }
}

/// generated route for
/// [SubmittedSaveSuccessPage]
class SubmittedSaveSuccessRoute extends PageRouteInfo<void> {
  const SubmittedSaveSuccessRoute({List<PageRouteInfo>? children})
      : super(
          SubmittedSaveSuccessRoute.name,
          initialChildren: children,
        );

  static const String name = 'SubmittedSaveSuccessRoute';

  static const PageInfo<void> page = PageInfo<void>(name);
}

/// generated route for
/// [SyncLoadingPage]
class SyncLoadingRoute extends PageRouteInfo<void> {
  const SyncLoadingRoute({List<PageRouteInfo>? children})
      : super(
          SyncLoadingRoute.name,
          initialChildren: children,
        );

  static const String name = 'SyncLoadingRoute';

  static const PageInfo<void> page = PageInfo<void>(name);
}

/// generated route for
/// [UnauthenticatedScreenWrapper]
class UnauthenticatedRouteWrapper extends PageRouteInfo<void> {
  const UnauthenticatedRouteWrapper({List<PageRouteInfo>? children})
      : super(
          UnauthenticatedRouteWrapper.name,
          initialChildren: children,
        );

  static const String name = 'UnauthenticatedRouteWrapper';

  static const PageInfo<void> page = PageInfo<void>(name);
}

/// generated route for
/// [UnitStepPage]
class FieldUnitStepRoute extends PageRouteInfo<FieldUnitStepRouteArgs> {
  FieldUnitStepRoute({
    Key? key,
    required String code,
    List<ReviewerNote>? fixNotes,
    List<PageRouteInfo>? children,
  }) : super(
          FieldUnitStepRoute.name,
          args: FieldUnitStepRouteArgs(
            key: key,
            code: code,
            fixNotes: fixNotes,
          ),
          initialChildren: children,
        );

  static const String name = 'FieldUnitStepRoute';

  static const PageInfo<FieldUnitStepRouteArgs> page =
      PageInfo<FieldUnitStepRouteArgs>(name);
}

class FieldUnitStepRouteArgs {
  const FieldUnitStepRouteArgs({
    this.key,
    required this.code,
    this.fixNotes,
  });

  final Key? key;

  final String code;

  final List<ReviewerNote>? fixNotes;

  @override
  String toString() {
    return 'FieldUnitStepRouteArgs{key: $key, code: $code, fixNotes: $fixNotes}';
  }
}

/// generated route for
/// [VideoPlayerPage]
class VideoPlayerRoute extends PageRouteInfo<VideoPlayerRouteArgs> {
  VideoPlayerRoute({
    required String path,
    Key? key,
    List<PageRouteInfo>? children,
  }) : super(
          VideoPlayerRoute.name,
          args: VideoPlayerRouteArgs(
            path: path,
            key: key,
          ),
          initialChildren: children,
        );

  static const String name = 'VideoPlayerRoute';

  static const PageInfo<VideoPlayerRouteArgs> page =
      PageInfo<VideoPlayerRouteArgs>(name);
}

class VideoPlayerRouteArgs {
  const VideoPlayerRouteArgs({
    required this.path,
    this.key,
  });

  final String path;

  final Key? key;

  @override
  String toString() {
    return 'VideoPlayerRouteArgs{path: $path, key: $key}';
  }
}

/// generated route for
/// [WarrantyCardPage]
class WarrantyCardRoute extends PageRouteInfo<WarrantyCardRouteArgs> {
  WarrantyCardRoute({
    Key? key,
    required FormOrigin origin,
    required String activityFacilityId,
    List<PageRouteInfo>? children,
  }) : super(
          WarrantyCardRoute.name,
          args: WarrantyCardRouteArgs(
            key: key,
            origin: origin,
            activityFacilityId: activityFacilityId,
          ),
          initialChildren: children,
        );

  static const String name = 'WarrantyCardRoute';

  static const PageInfo<WarrantyCardRouteArgs> page =
      PageInfo<WarrantyCardRouteArgs>(name);
}

class WarrantyCardRouteArgs {
  const WarrantyCardRouteArgs({
    this.key,
    required this.origin,
    required this.activityFacilityId,
  });

  final Key? key;

  final FormOrigin origin;

  final String activityFacilityId;

  @override
  String toString() {
    return 'WarrantyCardRouteArgs{key: $key, origin: $origin, activityFacilityId: $activityFacilityId}';
  }
}

/// generated route for
/// [WelcomePage]
class WelcomeRoute extends PageRouteInfo<void> {
  const WelcomeRoute({List<PageRouteInfo>? children})
      : super(
          WelcomeRoute.name,
          initialChildren: children,
        );

  static const String name = 'WelcomeRoute';

  static const PageInfo<void> page = PageInfo<void>(name);
}
