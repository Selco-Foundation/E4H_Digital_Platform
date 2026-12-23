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
    AuthenticatedRouteWrapper.name: (routeData) {
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: const AuthenticatedScreenWrapper(),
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
          fixNotes: args.fixNotes,
        ),
      );
    },
    FieldDownloadReportsRoute.name: (routeData) {
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: const DownloadReportsPage(),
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
      final args = routeData.argsAs<FieldBookmarkedRouteArgs>(
          orElse: () => const FieldBookmarkedRouteArgs());
      return AutoRoutePage<dynamic>(
        routeData: routeData,
        child: FieldBookmarkedPage(
          key: args.key,
          amc: args.amc,
        ),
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
  };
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
/// [DocumentStepPage]
class FieldDocumentStepRoute extends PageRouteInfo<FieldDocumentStepRouteArgs> {
  FieldDocumentStepRoute({
    Key? key,
    required ReportDocument kind,
    required String activityFacilityId,
    required String userType,
    DocumentStore? store,
    PageRouteInfo<dynamic>? after,
    List<ReviewerNote>? fixNotes,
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
            fixNotes: fixNotes,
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
    this.fixNotes,
  });

  final Key? key;

  final ReportDocument kind;

  final String activityFacilityId;

  final String userType;

  final DocumentStore? store;

  final PageRouteInfo<dynamic>? after;

  final List<ReviewerNote>? fixNotes;

  @override
  String toString() {
    return 'FieldDocumentStepRouteArgs{key: $key, kind: $kind, activityFacilityId: $activityFacilityId, userType: $userType, store: $store, after: $after, fixNotes: $fixNotes}';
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
class FieldBookmarkedRoute extends PageRouteInfo<FieldBookmarkedRouteArgs> {
  FieldBookmarkedRoute({
    Key? key,
    bool amc = false,
    List<PageRouteInfo>? children,
  }) : super(
          FieldBookmarkedRoute.name,
          args: FieldBookmarkedRouteArgs(
            key: key,
            amc: amc,
          ),
          initialChildren: children,
        );

  static const String name = 'FieldBookmarkedRoute';

  static const PageInfo<FieldBookmarkedRouteArgs> page =
      PageInfo<FieldBookmarkedRouteArgs>(name);
}

class FieldBookmarkedRouteArgs {
  const FieldBookmarkedRouteArgs({
    this.key,
    this.amc = false,
  });

  final Key? key;

  final bool amc;

  @override
  String toString() {
    return 'FieldBookmarkedRouteArgs{key: $key, amc: $amc}';
  }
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
