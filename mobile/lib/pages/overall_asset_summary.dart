import 'dart:async';

import 'package:digit_ui_components/digit_components.dart';
import 'package:digit_ui_components/services/location_bloc.dart';
import 'package:digit_ui_components/theme/digit_extended_theme.dart';
import 'package:digit_ui_components/widgets/atoms/pop_up_card.dart';
import 'package:digit_ui_components/widgets/molecules/digit_card.dart';
import 'package:digit_ui_components/widgets/molecules/show_pop_up.dart';
import 'package:file_picker/src/platform_file.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:path/path.dart' as p;

import '../blocs/activity_facility/activity_facility.dart';
import '../blocs/activity_facility_bom/activity_facility_bom.dart';
import '../blocs/app_init/app_init.dart';
import '../blocs/asset_submission/asset_submission.dart';
import '../blocs/asset_type/asset_type.dart';
import '../blocs/cache_asset/cache_asset.dart';
import '../blocs/cache_completion_report/cache_completion_report.dart';
import '../blocs/overall_asset_summary/overall_asset_summary.dart';
import '../blocs/report_type/report_type.dart';
import '../blocs/selected_activity_facility/selected_activity_facility.dart';
import '../blocs/user_type/user_type.dart';
import '../model/activity_facility_workflow/activity_facility_workflow.dart';
import '../model/mdms/mdms.dart';
import '../model/solution_design_type/solution_design_type.dart';
import '../repositories/asset_submission_eligibility_repo.dart';
import '../repositories/activity_facility_workflow_repo.dart';
import '../repositories/asset_handover_document_repo.dart';
import '../repositories/dynamic_form_repo.dart';
import '../repositories/installation_completion_certificate_repo.dart';
import '../repositories/installation_images_repo.dart';
import '../repositories/warranty_card_repo.dart';
import '../router/app_router.dart';
import '../utils/document_upload_validation.dart';
import '../utils/extensions.dart';
import '../utils/i18_key_constants.dart' as i18;
import '../utils/required_bom_form_key_validation.dart';
import '../utils/sync_popup_guard.dart';
import '../utils/utils.dart';
import '../widgets/button/bom_buttons.dart';
import '../widgets/button/footer_button.dart';
import '../widgets/cards/dynamic_element_asset_summary.dart';
import '../widgets/cards/element_asset_summary.dart';
import '../widgets/customized_digit_widget/file_uploader.dart';
import '../widgets/header/back_navigation_help_header.dart';
import '../widgets/progress_indicator/operation_progress_overlay.dart';
import '../widgets/summary/existing_or_loader.dart';
import '../widgets/summary/summary.dart';
import '../widgets/rectification_badge.dart';
import '../utils/error_localization.dart';

@RoutePage()
class OverallAssetSummaryPage extends StatefulWidget {
  const OverallAssetSummaryPage({super.key, this.refresh});
  final int? refresh;
  @override
  State<OverallAssetSummaryPage> createState() =>
      _OverallAssetSummaryPageState();
}

class _OverallAssetSummaryPageState extends State<OverallAssetSummaryPage> {
  String? _currentProjectId;
  ActivityFacilityWorkflow? projectWorkflow;
  double? _latitude;
  double? _longitude;
  String? _system;
  late String userType = "";
  bool _didNavigateAfterSubmit = false;

  List<ExistingReport> _existingReports = [];
  List<PlatformFile> _pickedFiles = [];
  bool _isInitialCompletionLoading = false;

  StreamSubscription<LocationState>? _locSub;

  @override
  void initState() {
    super.initState();
    _reload();
  }

  @override
  void didUpdateWidget(covariant OverallAssetSummaryPage oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.refresh != oldWidget.refresh) {
      _reload();
    }
  }

  void _reload() {
    _locSub?.cancel();
    final locBloc = context.read<LocationBloc>();
    locBloc.add(const LocationEvent.requestPermission());
    locBloc.add(const LocationEvent.requestService());
    _locSub = locBloc.stream.listen((locationState) {
      if (locationState.latitude != null && locationState.longitude != null) {
        setState(() {
          _latitude = locationState.latitude;
          _longitude = locationState.longitude;
        });
      }
    });

    userType = context.read<UserTypeBloc>().state.maybeWhen(
          supervisor: () => USER_TYPES.SUPERVISOR.name,
          orElse: () => USER_TYPES.FIELD_STAFF.name,
        );
    final selState = context.read<SelectedActivityFacilityBloc>().state;
    selState.whenOrNull(selected: (project) {
      _currentProjectId = project.activityFacility.id;
      projectWorkflow = project;
      context
          .read<AssetSubmissionBloc>()
          .add(AssetSubmissionEvent.watch(_currentProjectId!));
      context.read<CacheAssetBloc>().add(CacheAssetEvent.start(
          project.activityFacility.id, userType, project));

      context.read<OverallAssetSummaryBloc>().add(
            OverallAssetSummaryEvent.loadCounts(
                activityFacilityId: project.activityFacility.id),
          );
      context.read<ActivityFacilityBomBloc>().add(
            ActivityFacilityBomEvent.syncIfNeeded(
              activityFacilityId: _currentProjectId!,
              facilityId: project.activityFacility.facility?.facilityId ?? "",
              userType: userType,
            ),
          );
      _loadProjectSystem();
      _loadInitialCompletion();
    });
  }

  @override
  void dispose() {
    _didNavigateAfterSubmit = false;
    _locSub?.cancel();
    super.dispose();
  }

  Future<bool> _ensureLocationLoaded(
      {Duration timeout = const Duration(seconds: 10)}) async {
    final locBloc = context.read<LocationBloc>();
    if (locBloc.state.latitude != null && locBloc.state.longitude != null) {
      return true;
    }
    try {
      final state = await locBloc.stream
          .firstWhere((s) => s.latitude != null && s.longitude != null)
          .timeout(timeout);
      setState(() {
        _latitude = state.latitude;
        _longitude = state.longitude;
      });
      return true;
    } catch (_) {
      return false;
    }
  }

  Future<void> _loadInitialCompletion() async {
    if (mounted) {
      setState(() => _isInitialCompletionLoading = true);
    }

    final isar = context.read<CacheAssetBloc>().isar;
    try {
      final combined = await loadInitialCompletion(
        isar: isar,
        projectId: _currentProjectId!,
        activityFacilityWorkflow: projectWorkflow!,
      );

      if (!mounted) return;
      setState(() {
        final docs = projectWorkflow?.workflow?.documents ?? [];
        _existingReports = combined.map((report) {
          if (report.fileType != 'pdf' || report.isRemote) {
            return report;
          }

          var name = report.fileName.trim().isNotEmpty
              ? report.fileName.trim()
              : p.basename(report.source);

          final normalized =
              normalizedInstallPdfNameFromPath(report.source, docs);
          if (normalized != null && normalized.isNotEmpty) {
            name = normalized;
          }

          return ExistingReport(
            isarId: report.isarId,
            source: report.source,
            fileName: name,
            fileType: report.fileType,
            isRemote: report.isRemote,
          );
        }).toList();
        _pickedFiles = [];
      });
    } finally {
      if (mounted) {
        setState(() => _isInitialCompletionLoading = false);
      }
    }
  }

  Future<void> _handleUploads(List<PlatformFile> picked) async {
    final copied = await copyPickedFilesLocally(picked);
    if (!mounted) return;
    setState(() {
      _pickedFiles = copied;
    });
  }

  Future<void> _loadProjectSystem() async {
    if (_currentProjectId == null) return;

    final isar = context.read<ActivityFacilityBloc>().isar;

    final initState = context.read<AppInitialization>().state;
    final solutionDesignList =
        initState.maybeWhen<List<Mdms<SolutionDesignType>>>(
      initialized: (_, __, ___, ____, _____, ______, solutionDesign, _______) =>
          solutionDesign,
      orElse: () => const [],
    );

    final facilityCode = projectWorkflow?.activityFacility.facility
        ?.facilityDetails?.solar_solution_design_type;
    final facilitySystemType =
        projectWorkflow?.activityFacility.facility?.facilityDetails?.systemType;

    final sys = await ActivityFacilityWorkflowRepository()
        .getActivityFacilitySystem(
            isar: isar,
            activityFacilityId: _currentProjectId!,
            solutionDesignList: solutionDesignList,
            facilitySystemType: facilitySystemType,
            facilitySolutionDesignCode: facilityCode);

    if (!mounted) return;
    setState(() => _system = sys);
  }

  // Installation images, completion certificate and handover document are
  // optional on rectification sites.
  bool get _isRectification => isRectificationSite(projectWorkflow);

  Future<bool> _hasInstallationImages() async {
    if (_currentProjectId == null) return false;

    final repo =
        InstallationImagesRepository(context.read<CacheAssetBloc>().isar);
    return repo.hasCachedImages(
      activityFacilityId: _currentProjectId!,
    );
  }

  /// Re-reads the section/image toggles from the server just before Submit.
  /// True when one changed since the user filled the report, so they review
  /// it first. Offline it is false: the last known toggles stand.
  Future<bool> _reportSectionsChanged(String userType) async {
    if (_currentProjectId == null) return false;
    try {
      final changed = await BomRepository().refreshApplicabilityFromServer(
        isar: context.read<ActivityFacilityBloc>().isar,
        activityFacilityId: _currentProjectId!,
        userType: userType,
      );
      return changed.isNotEmpty;
    } catch (_) {
      return false;
    }
  }

  /// Every image group that applies to this facility has its required number
  /// of images; also catches a group switched on after the images were taken.
  Future<bool> _hasRequiredInstallationImages(String userType) async {
    final isar = context.read<CacheAssetBloc>().isar;
    if (!await _hasInstallationImages()) return false;
    final systemType = _system;
    if (systemType == null || systemType.isEmpty) return true;

    final bomValues = await BomRepository().getInitialFormValues(
      isar: isar,
      activityFacilityId: _currentProjectId!,
      userType: userType,
    );
    final missing = await InstallationImagesRepository(isar)
        .missingRequiredImages(
      activityFacilityId: _currentProjectId!,
      systemType: systemType,
      bomValues: bomValues,
    );
    return missing.isEmpty;
  }

  Future<bool> _hasInstallationCompletionCertificate() async {
    if (_currentProjectId == null) return false;

    final repo = InstallationCompletionCertificateRepository(
      context.read<CacheAssetBloc>().isar,
    );
    return repo.hasCachedFiles(
      activityFacilityId: _currentProjectId!,
    );
  }

  Future<bool> _hasAssetHandoverDocument() async {
    if (_currentProjectId == null) return false;

    final repo = AssetHandoverDocumentRepository(
      context.read<CacheAssetBloc>().isar,
    );
    return repo.hasCachedFiles(
      activityFacilityId: _currentProjectId!,
    );
  }

  Future<bool> _hasWarrantyCard() async {
    if (_currentProjectId == null) return false;

    final repo = WarrantyCardRepository(
      context.read<CacheAssetBloc>().isar,
    );
    return repo.hasCachedFiles(
      activityFacilityId: _currentProjectId!,
    );
  }

  void _showInstallationImagesRequiredPopup() {
    final theme = Theme.of(context);
    final textTheme = theme.digitTextTheme(context);

    showCustomPopup(
      context: context,
      builder: (ctx) => Popup(
        type: PopUpType.alert,
        onCrossTap: () => Navigator.of(ctx).pop(),
        onOutsideTap: () => Navigator.of(ctx).pop(),
        title: "Required Installation Images",
        actionAlignment: MainAxisAlignment.center,
        actions: const [],
        additionalWidgets: [
          Text(
            "Enter required installation images",
            textAlign: TextAlign.center,
            style: textTheme.bodyL.copyWith(
              color: theme.colorTheme.text.primary,
              fontWeight: FontWeight.w600,
            ),
          ),
        ],
      ),
    );
  }

  Future<MissingRequiredDocumentMessage?>
      _missingRequiredDocumentMessage() async {
    return missingRequiredDocumentMessage(
      hasInstallationCompletionCertificate:
          await _hasInstallationCompletionCertificate(),
      hasAssetHandoverDocument: await _hasAssetHandoverDocument(),
      localizationKeys: RequiredDocumentLocalizationKeys(
        requiredInstallationCompletionCertificateTitle:
            i18.overallAssetSummary.requiredInstallationCompletionCertificate,
        uploadRequiredInstallationCompletionCertificateMessage: i18
            .overallAssetSummary
            .uploadRequiredInstallationCompletionCertificate,
        requiredAssetHandoverDocumentTitle:
            i18.overallAssetSummary.requiredAssetHandoverDocument,
        uploadRequiredAssetHandoverDocumentMessage:
            i18.overallAssetSummary.uploadRequiredAssetHandoverDocument,
        requiredBothDocumentsTitle:
            i18.overallAssetSummary.requiredInstallationDocuments,
        uploadRequiredBothDocumentsMessage: i18.overallAssetSummary
            .uploadRequiredInstallationCompletionCertificateAndAssetHandoverDocument,
      ),
    );
  }

  void _showRequiredDocumentPopup(MissingRequiredDocumentMessage message) {
    final theme = Theme.of(context);
    final textTheme = theme.digitTextTheme(context);

    showCustomPopup(
      context: context,
      builder: (ctx) => Popup(
        type: PopUpType.alert,
        onCrossTap: () => Navigator.of(ctx).pop(),
        onOutsideTap: () => Navigator.of(ctx).pop(),
        title: context.translate(message.titleKey),
        actionAlignment: MainAxisAlignment.center,
        actions: const [],
        additionalWidgets: [
          Text(
            context.translate(message.messageKey),
            textAlign: TextAlign.center,
            style: textTheme.bodyL.copyWith(
              color: theme.colorTheme.text.primary,
              fontWeight: FontWeight.w600,
            ),
          ),
        ],
      ),
    );
  }

  void _showRequiredBomFormKeysPopup(
    MissingRequiredBomFormKeysMessage message,
  ) {
    final theme = Theme.of(context);
    final textTheme = theme.digitTextTheme(context);

    showCustomPopup(
      context: context,
      builder: (ctx) => Popup(
        type: PopUpType.alert,
        onCrossTap: () => Navigator.of(ctx).pop(),
        onOutsideTap: () => Navigator.of(ctx).pop(),
        title: context.translate(message.title),
        actionAlignment: MainAxisAlignment.center,
        actions: const [],
        additionalWidgets: [
          Text(
            context.translate(message.message),
            textAlign: TextAlign.center,
            style: textTheme.bodyL.copyWith(
              color: theme.colorTheme.text.primary,
              fontWeight: FontWeight.w600,
            ),
          ),
          const SizedBox(height: spacer4),
          ...message.missingMessages.map(
            (missingMessage) => Padding(
              padding: const EdgeInsets.only(bottom: spacer2),
              child: Text(
                context.translate(missingMessage),
                textAlign: TextAlign.center,
                style: textTheme.bodyL.copyWith(
                  color: theme.colorTheme.text.primary,
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  void _handleAddDetailPress(String assetTypeCode) {
    context
        .read<AssetTypeBloc>()
        .add(AssetTypeEvent.typeSelected(assetTypeCode));

    saveCacheSpecification(
      context,
      activityFacilityId: _currentProjectId!,
      project: projectWorkflow,
      selectedAssetType: assetTypeCode,
    );

    final isSupervisor = context.read<UserTypeBloc>().state.maybeWhen(
          supervisor: () => true,
          orElse: () => false,
        );

    isSupervisor
        ? context.router.push(const SpecificationRoute())
        : context.router.push(const AssetTypeDetailRoute());
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final textTheme = theme.digitTextTheme(context);

    return MultiBlocListener(
      listeners: [
        BlocListener<ActivityFacilityBomBloc, ActivityFacilityBomState>(
          listener: (context, state) {
            state.maybeWhen(
              loading: () {},
              success: (savedBomValues) async {
                await _loadInitialCompletion();
              },
              failure: (msg) {
                context.showSnackBar(
                  SnackBar(
                      content:
                          Text(context.translate(i18.common.bomSyncFailed))),
                );
              },
              orElse: () {},
            );
          },
        ),
        BlocListener<CacheAssetBloc, CacheAssetState>(
          listener: (context, cacheState) {
            cacheState.whenOrNull(
              success: () {
                context.read<OverallAssetSummaryBloc>().add(
                      OverallAssetSummaryEvent.loadCounts(
                          activityFacilityId: _currentProjectId!),
                    );
              },
              failure: (error) {
                context.read<OverallAssetSummaryBloc>().add(
                      OverallAssetSummaryEvent.loadCounts(
                          activityFacilityId: _currentProjectId!),
                    );
                context.showSnackBar(
                  SnackBar(
                      content: Text(
                          '${context.translate(i18.common.syncFailed)}: ${context.localizeError(error)}')),
                );
              },
            );
          },
        ),
      ],
      child: BlocBuilder<UserTypeBloc, UserTypeState>(
        builder: (context, userState) {
          return BlocListener<SelectedActivityFacilityBloc,
              SelectedActivityFacilityState>(
            listenWhen: (prev, curr) =>
                curr.maybeWhen(selected: (_) => true, orElse: () => false),
            listener: (context, state) {
              state.whenOrNull(
                selected: (_) {
                  if (mounted) _reload();
                },
              );
            },
            child: Scaffold(
              body: BlocBuilder<ReportTypeBloc, ReportTypeState>(
                builder: (context, reportState) {
                  final bool isNewReport = reportState.maybeWhen(
                      newReport: () => true, orElse: () => false);
                  final bool isInboxReport = reportState.maybeWhen(
                      inbox: () => true, orElse: () => false);
                  final bool isSubmittedReport = reportState.maybeWhen(
                      submitted: () => true, orElse: () => false);

                  return BlocConsumer<AssetSubmissionBloc,
                      AssetSubmissionState>(
                    listener: (context, assetSubmissionState) {
                      assetSubmissionState.whenOrNull(
                        success: () {
                          ScaffoldMessenger.of(context).clearSnackBars();
                          context.showSnackBar(
                            SnackBar(
                                content: Text(context.translate(i18
                                    .overallAssetSummary
                                    .allAssetsSubmittedSuccessfully))),
                          );

                          final router = context.router.root;
                          SyncPopupGuard.suppressNextHomePopup();
                          WidgetsBinding.instance.addPostFrameCallback((_) {
                            if (!mounted) return;
                            if (router.canPop()) {
                              router.popAndPush(
                                  const SubmittedSaveSuccessRoute());
                            } else {
                              router.push(const SubmittedSaveSuccessRoute());
                            }
                          });
                        },
                        failure: (progress) {
                          final error =
                              progress.errorMessage ?? ErrorKeys.generic;
                          ScaffoldMessenger.of(context).clearSnackBars();
                          if (isSessionExpiredMessage(error)) {
                            handleSessionExpired(context);
                            return;
                          }
                          context.showSnackBar(SnackBar(
                              content: Text(context.localizeError(error))));
                          _didNavigateAfterSubmit = false;
                        },
                        initial: () {},
                      );
                    },
                    builder: (BuildContext context,
                        AssetSubmissionState assetSubmissionState) {
                      final progress = assetSubmissionState.maybeWhen(
                        inProgress: (progress) => progress,
                        failure: (progress) => progress,
                        orElse: () => null,
                      );
                      return Stack(
                        children: [
                          ScrollableContent(
                            enableFixedDigitButton: true,
                            backgroundColor:
                                theme.colorTheme.generic.background,
                            header: const BackNavigationHelpHeaderWidget(
                              showBackNavigation: true,
                              showHelp: false,
                            ),
                            footer: BlocBuilder<OverallAssetSummaryBloc,
                                OverallAssetSummaryState>(
                              builder: (context, overallState) {
                                final String resolvedUserType =
                                    userState.maybeWhen(
                                  supervisor: () => USER_TYPES.SUPERVISOR.name,
                                  orElse: () => USER_TYPES.FIELD_STAFF.name,
                                );

                                return FutureBuilder<bool>(
                                  key: ValueKey(_currentProjectId),
                                  future: AssetSubmissionEligibilityRepository(
                                    context.read<ActivityFacilityBloc>().isar,
                                  ).hasReadyAssets(_currentProjectId ?? '',
                                      allowZeroAssets: _isRectification),
                                  builder: (context, readiness) {
                                    final isDisabled = readiness.data != true;
                                    return reportState.maybeWhen(
                                      submitted: () => const SizedBox.shrink(),
                                      orElse: () => FooterButton(
                                        showSuffixIcon: false,
                                        text: progress?.isActive == true
                                            ? 'Submitting...'
                                            : context.translate(
                                                i18.common.coreCommonSubmit),
                                        isDisabled: progress?.isActive == true
                                            ? true
                                            : isDisabled,
                                        onPress: progress?.isActive == true
                                            ? () {}
                                            : () async {
                                                if (isDisabled) return;
                                                final isar = context
                                                    .read<
                                                        ActivityFacilityBloc>()
                                                    .isar;
                                                if (await _reportSectionsChanged(
                                                    resolvedUserType)) {
                                                  if (!mounted) return;
                                                  _showRequiredDocumentPopup(
                                                    MissingRequiredDocumentMessage(
                                                      titleKey: i18
                                                          .overallAssetSummary
                                                          .reportSectionsUpdated,
                                                      messageKey: i18
                                                          .overallAssetSummary
                                                          .reviewUpdatedReportSections,
                                                    ),
                                                  );
                                                  return;
                                                }
                                                if (resolvedUserType ==
                                                        USER_TYPES
                                                            .SUPERVISOR.name &&
                                                    !_isRectification &&
                                                    !await _hasRequiredInstallationImages(
                                                        resolvedUserType)) {
                                                  if (!mounted) return;
                                                  _showInstallationImagesRequiredPopup();
                                                  return;
                                                }
                                                if (resolvedUserType ==
                                                    USER_TYPES
                                                        .SUPERVISOR.name) {
                                                  final missingDocumentMessage =
                                                      _isRectification
                                                          ? null
                                                          : await _missingRequiredDocumentMessage();
                                                  if (!mounted) return;
                                                  if (missingDocumentMessage !=
                                                      null) {
                                                    _showRequiredDocumentPopup(
                                                      missingDocumentMessage,
                                                    );
                                                    return;
                                                  }
                                                  if (!_isRectification &&
                                                      !await _hasWarrantyCard()) {
                                                    if (!mounted) return;
                                                    _showRequiredDocumentPopup(
                                                      MissingRequiredDocumentMessage(
                                                        titleKey: i18
                                                            .overallAssetSummary
                                                            .requiredWarrantyCard,
                                                        messageKey: i18
                                                            .overallAssetSummary
                                                            .uploadRequiredWarrantyCard,
                                                      ),
                                                    );
                                                    return;
                                                  }
                                                  final missingBomFormKeysMessage =
                                                      _isRectification
                                                          ? null
                                                          : await missingRequiredBomFormKeysMessage(
                                                              isar: isar,
                                                              activityFacilityId:
                                                                  _currentProjectId!,
                                                              userType:
                                                                  resolvedUserType,
                                                              systemCode:
                                                                  _system,
                                                            );
                                                  if (!mounted) return;
                                                  if (missingBomFormKeysMessage !=
                                                      null) {
                                                    _showRequiredBomFormKeysPopup(
                                                      missingBomFormKeysMessage,
                                                    );
                                                    return;
                                                  }
                                                }
                                                await _ensureLocationLoaded();
                                                if (!mounted) return;

                                                final selState = this
                                                    .context
                                                    .read<
                                                        SelectedActivityFacilityBloc>()
                                                    .state;
                                                selState.whenOrNull(
                                                    selected: (project) {
                                                  this
                                                      .context
                                                      .read<
                                                          ActivityFacilityBloc>()
                                                      .add(
                                                        ActivityFacilityEvent
                                                            .addUnSubmitted(
                                                                project,
                                                                resolvedUserType),
                                                      );

                                                  final lat =
                                                      _latitude?.toString() ??
                                                          '';
                                                  final lng =
                                                      _longitude?.toString() ??
                                                          '';

                                                  final keptExisting =
                                                      _existingReports.map((e) =>
                                                          CompletionFileInput(
                                                            projectId:
                                                                _currentProjectId!,
                                                            filePath:
                                                                e.filePath,
                                                            fileType:
                                                                e.fileType,
                                                            fileName:
                                                                e.fileName,
                                                            latitude: lat,
                                                            longitude: lng,
                                                            index: null,
                                                          ));

                                                  final pickedInputs =
                                                      _pickedFiles
                                                          .where((pf) =>
                                                              pf.path != null &&
                                                              pf.path!
                                                                  .isNotEmpty)
                                                          .map((pf) =>
                                                              CompletionFileInput(
                                                                projectId:
                                                                    _currentProjectId!,
                                                                filePath:
                                                                    pf.path!,
                                                                fileType:
                                                                    inferFileType(
                                                                        pf.path!),
                                                                fileName: pf
                                                                        .name
                                                                        .isNotEmpty
                                                                    ? pf.name
                                                                    : p.basename(
                                                                        pf.path!),
                                                                latitude: lat,
                                                                longitude: lng,
                                                                index: null,
                                                              ));

                                                  final inputs = [
                                                    ...keptExisting,
                                                    ...pickedInputs
                                                  ].toList();

                                                  context
                                                      .read<
                                                          CacheCompletionReportBloc>()
                                                      .add(
                                                        CacheCompletionReportEvent
                                                            .replaceAllForProject(
                                                          projectId:
                                                              _currentProjectId!,
                                                          files: inputs,
                                                        ),
                                                      );
                                                  context
                                                      .read<
                                                          AssetSubmissionBloc>()
                                                      .add(
                                                        AssetSubmissionEvent
                                                            .submitAll(
                                                          activityFacilityId:
                                                              project
                                                                  .activityFacility
                                                                  .id,
                                                          facilityId: project
                                                                  .activityFacility
                                                                  .facility
                                                                  ?.facilityId ??
                                                              "",
                                                          userType:
                                                              resolvedUserType,
                                                        ),
                                                      );
                                                });
                                              },
                                      ),
                                    );
                                  },
                                );
                              },
                            ),
                            children: [
                              Padding(
                                padding: const EdgeInsets.symmetric(
                                    vertical: spacer2, horizontal: spacer4),
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    if (_isRectification) ...[
                                      const RectificationBadge(),
                                      const SizedBox(height: spacer2),
                                    ],
                                    Text(
                                      'Summary',
                                      style: textTheme.headingXl.copyWith(
                                          color: theme
                                              .colorTheme.primary.primary2),
                                    ),
                                    const SizedBox(height: spacer4),
                                    BlocBuilder<OverallAssetSummaryBloc,
                                        OverallAssetSummaryState>(
                                      builder: (context, state) {
                                        return state.when(
                                          initial: () {
                                            return DigitCard(
                                              children: [
                                                ElementAssetSummary(
                                                    count: 0,
                                                    text: context.translate(i18
                                                        .assetCount.batteries)),
                                                ElementAssetSummary(
                                                  count: 0,
                                                  text: context.translate(
                                                      i18.assetCount.inverters),
                                                ),
                                                ElementAssetSummary(
                                                    count: 0,
                                                    text: context.translate(
                                                        i18.assetCount.panels)),
                                                const SizedBox(height: spacer6),
                                                DigitButton(
                                                  mainAxisSize:
                                                      MainAxisSize.max,
                                                  label: context.translate(i18
                                                      .overallAssetSummary
                                                      .addMoreAssets),
                                                  prefixIcon: Icons.add_box,
                                                  onPressed: () {},
                                                  type: DigitButtonType.primary,
                                                  size: DigitButtonSize.medium,
                                                ),
                                              ],
                                            );
                                          },
                                          loading: () {
                                            return DigitCard(
                                              children: [
                                                Row(
                                                  mainAxisAlignment:
                                                      MainAxisAlignment
                                                          .spaceEvenly,
                                                  children: [
                                                    ElementAssetSummary(
                                                        count: 0,
                                                        text: context.translate(
                                                            i18.assetCount
                                                                .batteries)),
                                                    ElementAssetSummary(
                                                        count: 0,
                                                        text: context.translate(
                                                            i18.assetCount
                                                                .inverters)),
                                                    ElementAssetSummary(
                                                        count: 0,
                                                        text: context.translate(
                                                            i18.assetCount
                                                                .panels)),
                                                  ],
                                                ),
                                                const SizedBox(height: spacer6),
                                                const Center(
                                                    child:
                                                        CircularProgressIndicator()),
                                                const SizedBox(height: spacer6),
                                                DigitButton(
                                                  mainAxisSize:
                                                      MainAxisSize.max,
                                                  label: context.translate(i18
                                                      .overallAssetSummary
                                                      .addMoreAssets),
                                                  prefixIcon: Icons.add_box,
                                                  onPressed: () {},
                                                  type: DigitButtonType.primary,
                                                  size: DigitButtonSize.medium,
                                                ),
                                              ],
                                            );
                                          },
                                          error: (message) {
                                            return DigitCard(
                                              children: [
                                                Center(
                                                  child: Text(
                                                    '${context.translate(i18.overallAssetSummary.errorLoadingCounts)}:\n${context.localizeError(message)}',
                                                    style: textTheme.bodyL
                                                        .copyWith(
                                                            color: theme
                                                                .colorTheme
                                                                .alert
                                                                .error),
                                                    textAlign: TextAlign.center,
                                                  ),
                                                ),
                                                const SizedBox(height: spacer6),
                                                DigitButton(
                                                  mainAxisSize:
                                                      MainAxisSize.max,
                                                  label: context.translate(
                                                      i18.common.retry),
                                                  prefixIcon: Icons.refresh,
                                                  onPressed: () {
                                                    final selState = context
                                                        .read<
                                                            SelectedActivityFacilityBloc>()
                                                        .state;
                                                    selState.whenOrNull(
                                                        selected: (project) {
                                                      context
                                                          .read<
                                                              OverallAssetSummaryBloc>()
                                                          .add(
                                                            OverallAssetSummaryEvent
                                                                .loadCounts(
                                                              activityFacilityId:
                                                                  project
                                                                      .activityFacility
                                                                      .id,
                                                            ),
                                                          );
                                                    });
                                                  },
                                                  type: DigitButtonType.primary,
                                                  size: DigitButtonSize.medium,
                                                ),
                                              ],
                                            );
                                          },
                                          loaded: (int batteryCount,
                                              int inverterCount,
                                              int panelCount) {
                                            final fromNewOrReport =
                                                isNewReport || isInboxReport;
                                            return DigitCard(
                                              children: [
                                                DynamicElementAssetSummary(
                                                  isInitial: fromNewOrReport,
                                                  assetTypeCode: ASSET_TYPES
                                                      .BATTERY.name
                                                      .toLowerCase(),
                                                  count: batteryCount,
                                                  text: context.translate(
                                                      i18.assetCount.batteries),
                                                  onAddDetailPress: () {
                                                    _handleAddDetailPress(
                                                        ASSET_TYPES
                                                            .BATTERY.name);
                                                  },
                                                  onPress: () {
                                                    context
                                                        .read<AssetTypeBloc>()
                                                        .add(AssetTypeEvent
                                                            .typeSelected(
                                                                ASSET_TYPES
                                                                    .BATTERY
                                                                    .name));
                                                    context.router.push(
                                                        const AssetSummaryRoute());
                                                  },
                                                ),
                                                DynamicElementAssetSummary(
                                                  isInitial: fromNewOrReport,
                                                  assetTypeCode: ASSET_TYPES
                                                      .INVERTER.name
                                                      .toLowerCase(),
                                                  count: inverterCount,
                                                  text: context.translate(
                                                      i18.assetCount.inverters),
                                                  onAddDetailPress: () {
                                                    _handleAddDetailPress(
                                                        ASSET_TYPES
                                                            .INVERTER.name);
                                                  },
                                                  onPress: () {
                                                    context
                                                        .read<AssetTypeBloc>()
                                                        .add(AssetTypeEvent
                                                            .typeSelected(
                                                                ASSET_TYPES
                                                                    .INVERTER
                                                                    .name));
                                                    context.router.push(
                                                        const AssetSummaryRoute());
                                                  },
                                                ),
                                                reportState.maybeWhen(
                                                  submitted: () =>
                                                      DynamicElementAssetSummary(
                                                    isInitial: fromNewOrReport,
                                                    assetTypeCode: ASSET_TYPES
                                                        .PANEL.name
                                                        .toLowerCase(),
                                                    lastCard: true,
                                                    count: panelCount,
                                                    text: context.translate(
                                                        i18.assetCount.panels),
                                                    onAddDetailPress: () {
                                                      _handleAddDetailPress(
                                                          ASSET_TYPES
                                                              .PANEL.name);
                                                    },
                                                    onPress: () {
                                                      context
                                                          .read<AssetTypeBloc>()
                                                          .add(AssetTypeEvent
                                                              .typeSelected(
                                                                  ASSET_TYPES
                                                                      .PANEL
                                                                      .name));
                                                      context.router.push(
                                                          const AssetSummaryRoute());
                                                    },
                                                  ),
                                                  orElse: () => Column(
                                                    children: [
                                                      DynamicElementAssetSummary(
                                                        assetTypeCode:
                                                            ASSET_TYPES
                                                                .PANEL.name
                                                                .toLowerCase(),
                                                        lastCard:
                                                            fromNewOrReport,
                                                        isInitial:
                                                            fromNewOrReport,
                                                        count: panelCount,
                                                        text: context.translate(
                                                            i18.assetCount
                                                                .panels),
                                                        onAddDetailPress: () {
                                                          _handleAddDetailPress(
                                                              ASSET_TYPES
                                                                  .PANEL.name);
                                                        },
                                                        onPress: () {
                                                          context
                                                              .read<
                                                                  AssetTypeBloc>()
                                                              .add(AssetTypeEvent
                                                                  .typeSelected(
                                                                      ASSET_TYPES
                                                                          .PANEL
                                                                          .name));
                                                          context.router.push(
                                                              const AssetSummaryRoute());
                                                        },
                                                      ),
                                                      if (!fromNewOrReport)
                                                        DigitButton(
                                                          mainAxisSize:
                                                              MainAxisSize.max,
                                                          label: context.translate(i18
                                                              .overallAssetSummary
                                                              .addMoreAssets),
                                                          prefixIcon:
                                                              Icons.add_box,
                                                          onPressed: () {
                                                            context.router.push(
                                                                const SelectAssetTypeRoute());
                                                          },
                                                          type: DigitButtonType
                                                              .primary,
                                                          size: DigitButtonSize
                                                              .medium,
                                                        )
                                                    ],
                                                  ),
                                                ),
                                              ],
                                            );
                                          },
                                        );
                                      },
                                    ),
                                    const SizedBox(height: spacer4),
                                    DigitCard(
                                      children: [
                                        Text(
                                          'Installation Completion Report',
                                          style: textTheme.headingM.copyWith(
                                            color: theme
                                                .colorTheme.primary.primary2,
                                          ),
                                        ),
                                        ...(isNewReport || isInboxReport
                                            ? [
                                                Text(
                                                  'Please fill out all sections of the report or upload relevant documents.',
                                                  style: textTheme.bodyS
                                                      .copyWith(
                                                          color: theme
                                                              .colorTheme
                                                              .primary
                                                              .primary2),
                                                ),
                                              ]
                                            : []),
                                        ...[
                                          BlocBuilder<AppInitialization,
                                              InitState>(
                                            builder: (context, state) {
                                              return state.maybeWhen(
                                                orElse: () =>
                                                    const SizedBox.shrink(),
                                                initialized: (
                                                  appConfig,
                                                  assetCount,
                                                  assetType,
                                                  system,
                                                  warranty,
                                                  brand,
                                                  solutionDesign,
                                                  solutionDesignBom,
                                                ) {
                                                  return Column(
                                                    children: [
                                                      if (_system != null)
                                                        BomButtonsSection(
                                                          key: PageStorageKey(
                                                              'bom-buttons-${_currentProjectId!}'),
                                                          solutionDesignBom:
                                                              solutionDesignBom,
                                                          systemCode: _system!,
                                                          projectId:
                                                              _currentProjectId!,
                                                          origin: isSubmittedReport
                                                              ? FormOrigin
                                                                  .submitted
                                                              : FormOrigin
                                                                  .overallSummary,
                                                        ),
                                                    ],
                                                  );
                                                },
                                              );
                                            },
                                          )
                                        ],
                                        ...(isNewReport || isInboxReport
                                            ? [
                                                FileUploadWidget(
                                                    allowedExtensions: const [
                                                      "pdf",
                                                      "jpg",
                                                      "jpeg",
                                                      "png"
                                                    ],
                                                    showPreview: true,
                                                    allowMultiples: true,
                                                    label: context.translate(i18
                                                        .overallAssetSummary
                                                        .upload),
                                                    onFilesSelected: (files) {
                                                      if (files.isEmpty) {
                                                        return <PlatformFile,
                                                            String?>{};
                                                      }
                                                      _ensureLocationLoaded();
                                                      _handleUploads(files);

                                                      return <PlatformFile,
                                                          String?>{};
                                                    }),
                                                ExistingFilesOrLoader(
                                                  existingReports:
                                                      _existingReports,
                                                  workflowDocuments:
                                                      projectWorkflow?.workflow
                                                              ?.documents ??
                                                          [],
                                                  isLoading:
                                                      _isInitialCompletionLoading,
                                                  readOnly: false,
                                                  onRemove: (r) {
                                                    setState(() {
                                                      _existingReports
                                                          .remove(r);
                                                    });
                                                  },
                                                ),
                                              ]
                                            : [
                                                ExistingFilesOrLoader(
                                                  existingReports:
                                                      _existingReports,
                                                  workflowDocuments:
                                                      projectWorkflow?.workflow
                                                              ?.documents ??
                                                          [],
                                                  isLoading:
                                                      _isInitialCompletionLoading,
                                                  readOnly: true,
                                                ),
                                              ]),
                                      ],
                                    ),
                                  ],
                                ),
                              ),
                            ],
                          ),
                          OperationProgressOverlay(
                            progress: progress,
                            onClose: progress?.isFailure == true
                                ? () => context
                                    .read<AssetSubmissionBloc>()
                                    .add(const AssetSubmissionEvent.dismiss())
                                : null,
                          ),
                        ],
                      );
                    },
                  );
                },
              ),
            ),
          );
        },
      ),
    );
  }
}
