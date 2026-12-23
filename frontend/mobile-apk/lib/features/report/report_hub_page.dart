import 'dart:async';

import 'package:digit_ui_components/services/location_bloc.dart';
import 'package:collection/collection.dart';
import 'package:field_ui/field_ui.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:isar_community/isar.dart';

import '../../blocs/activity_facility/activity_facility.dart';
import '../../blocs/activity_facility_bom/activity_facility_bom.dart';
import '../../blocs/app_init/app_init.dart';
import '../../blocs/asset_submission/asset_submission.dart';
import '../../blocs/cache_asset/cache_asset.dart';
import '../../blocs/overall_asset_summary/overall_asset_summary.dart';
import '../../blocs/selected_activity_facility/selected_activity_facility.dart';
import '../../blocs/user_type/user_type.dart';
import '../../data/nosql/cache_add_new_asset.dart';
import '../../data/nosql/cache_asset_count.dart';
import '../../model/activity_facility_workflow/activity_facility_workflow.dart';
import '../../model/mdms/mdms.dart';
import '../../model/solution_design_type/solution_design_type.dart';
import '../../model/solution_design_type_bom/solution_design_type_bom.dart';
import '../../repositories/activity_facility_workflow_repo.dart';
import '../../repositories/asset_handover_document_repo.dart';
import '../../repositories/dynamic_form_repo.dart';
import '../../repositories/installation_completion_certificate_repo.dart';
import '../../repositories/installation_images_repo.dart';
import '../../repositories/warranty_card_repo.dart';
import '../../router/app_router.dart';
import '../../utils/extensions.dart';
import '../../utils/utils.dart';
import '../../widgets/summary/summary.dart';
import '../i18n/installations_text.dart';
import '../i18n/report_text.dart';
import '../i18n/shell_text.dart';
import '../i18n/ui_text.dart';
import '../installations/installation_item.dart';
import '../shell/app_languages.dart';
import '../shell/bottom_nav.dart';
import '../shell/side_menu.dart';
import '../home/resume_store.dart';
import 'document_store.dart';
import '../installations/installation_card_view.dart';
import 'rejection.dart';
import 'reviewer_notes.dart';
import 'report_labels.dart';
import 'unit_draft_store.dart';
import 'other_docs_card.dart';
import 'send_store.dart';
import 'form_step_page.dart';

/// One MDMS form step (BOM, System Parameters, …) of the installation's system.
class _FormStep {
  const _FormStep({
    required this.label,
    required this.schemaName,
    required this.pageName,
    required this.system,
    required this.filled,
    this.action = '',
  });

  final String label;

  /// The old button's word before the form name: "View/Edit" (nothing saved
  /// yet), "Edit" (saved) or "Fill" (System Parameters not saved yet).
  final String action;
  final String schemaName;
  final String pageName;
  final bool system;
  final bool filled;
}

/// Unit type step: units saved on the phone and how far the old flow got.
class _UnitStep {
  const _UnitStep(this.code, this.count, this.progress, {this.draftCount, this.minCount = 1});

  final String code; // ASSET_TYPES name: BATTERY, INVERTER, PANEL
  final int count;
  final int progress;

  /// Units on the unsaved draft of the page; null when there is none.
  final int? draftCount;

  /// The page opens with this many units (MDMS minimum).
  final int minCount;

  /// The number the step page shows: saved units, else the draft's, else
  /// the page's starting count.
  int get shownCount => count > 0 ? count : ((draftCount ?? 0) > 0 ? draftCount! : minCount);
}

/// The installation report hub (design "hub"). It replaces the old overall
/// asset summary as the place a new report starts. Steps not rebuilt yet open
/// the old pages: unit types (I1b), MDMS forms (I2), photos and documents
/// (I3), send (I4 / I5: the old summary page still does the submit).
@RoutePage(name: 'FieldReportHubRoute')
class ReportHubPage extends StatefulWidget {
  const ReportHubPage({super.key});

  @override
  State<ReportHubPage> createState() => _ReportHubPageState();
}

class _ReportHubPageState extends State<ReportHubPage> {
  ActivityFacilityWorkflow? _wf;
  late final String _userType;
  bool _loading = true;
  int _gen = 0;

  List<_UnitStep> _units = const [];
  List<_FormStep> _forms = const [];
  bool _photos = false;
  String _system = '';
  bool _submitting = false;
  bool _warranty = false;
  bool _handover = false;
  bool _certificate = false;

  /// Rejected report the user can fix (I6); null otherwise.
  ReportRejection? _rej;
  Set<FixStep> _fixed = const {};

  /// Rejected: what was saved again since the rejection (step names and
  /// [FixTracker.docKey]s), and how many Other documents files there are.
  Set<String> _saved = const {};
  int _otherCount = 0;

  /// The checkboxes under the reviewer's notes, one per kind of note.
  bool _reportTicked = false;
  bool _otherTicked = false;
  bool _resubmitting = false;
  final _tracker = FixTracker();

  final _subs = <StreamSubscription<dynamic>>[];
  Timer? _debounce;

  Isar get _isar => context.read<ActivityFacilityBloc>().isar;
  String get _id => _wf!.activityFacility.id;

  @override
  void initState() {
    super.initState();
    _userType = context.read<UserTypeBloc>().state.maybeWhen(
      supervisor: () => USER_TYPES.SUPERVISOR.name,
      orElse: () => USER_TYPES.FIELD_STAFF.name,
    );
    _wf = context.read<SelectedActivityFacilityBloc>().state.whenOrNull(selected: (wf) => wf);
    if (_wf == null) return;
    if (canFixRejection(_wf!.status, _userType)) _rej = readRejection(_wf!);
    _startOldSetup();
    // Server data lands on the phone a moment later (assets, BOM): reload then.
    _subs
      ..add(context.read<CacheAssetBloc>().stream.listen((_) => _reloadSoon()))
      ..add(context.read<ActivityFacilityBomBloc>().stream.listen((_) => _reloadSoon()));
    _load();
  }

  @override
  void dispose() {
    for (final s in _subs) {
      s.cancel();
    }
    _debounce?.cancel();
    super.dispose();
  }

  /// The same setup the old overall summary did on open; the old step pages
  /// and the old submit rely on it.
  void _startOldSetup() {
    final wf = _wf!;
    context.read<LocationBloc>()
      ..add(const LocationEvent.requestPermission())
      ..add(const LocationEvent.requestService());
    context.read<AssetSubmissionBloc>().add(AssetSubmissionEvent.watch(_id));
    context.read<CacheAssetBloc>().add(CacheAssetEvent.start(_id, _userType, wf));
    context.read<OverallAssetSummaryBloc>().add(OverallAssetSummaryEvent.loadCounts(activityFacilityId: _id));
    context.read<ActivityFacilityBomBloc>().add(
      ActivityFacilityBomEvent.syncIfNeeded(
        activityFacilityId: _id,
        facilityId: wf.activityFacility.facility?.facilityId ?? '',
        userType: _userType,
      ),
    );
  }

  void _reloadSoon() {
    _debounce?.cancel();
    _debounce = Timer(const Duration(milliseconds: 300), _load);
  }

  Future<void> _load() async {
    if (_wf == null) return;
    final gen = ++_gen;
    final isar = _isar;
    final init = context.read<AppInitialization>().state;
    final solutionDesign = init.maybeWhen<List<Mdms<SolutionDesignType>>>(
      initialized: (_, __, ___, ____, _____, ______, sd, _______) => sd,
      orElse: () => const [],
    );
    final solutionDesignBom = init.maybeWhen<List<Mdms<SolutionDesignTypeBom>>>(
      initialized: (_, __, ___, ____, _____, ______, _______, sdb) => sdb,
      orElse: () => const [],
    );

    final units = <_UnitStep>[];
    final drafts = UnitDraftStore();
    final draftCodes = await drafts.codesWithDraft(_id);
    final assetCount = init.maybeWhen(
      initialized: (_, ac, ___, ____, _____, ______, _______, ________) => ac,
      orElse: () => null,
    );
    for (final t in [ASSET_TYPES.BATTERY, ASSET_TYPES.INVERTER, ASSET_TYPES.PANEL]) {
      final code = t.name.toLowerCase();
      final count =
          await isar.cacheAddNewAssets.where().activityFacilityIdEqualTo(_id).filter().assetTypeEqualTo(code).count();
      final rows = await isar.cacheAssetCounts.where().activityFacilityIdEqualTo(_id).findAll();
      final progress = rows
          .where((r) => r.assetType.trim().toLowerCase() == code)
          .fold<int>(0, (a, r) => (r.progress ?? 0) > a ? r.progress! : a);
      final draft = draftCodes.contains(t.name) ? await drafts.load(_id, t.name) : null;
      final limit = assetCount?.firstOrNull?.data.assetCount.firstWhereOrNull(
        (e) => e.assetTypeCode.toUpperCase() == t.name,
      );
      units.add(
        _UnitStep(
          t.name,
          count,
          progress,
          draftCount: draft?.count,
          minCount: (limit?.min ?? 0) > 0 ? limit!.min : 1,
        ),
      );
    }

    final facility = _wf!.activityFacility.facility?.facilityDetails;
    final system = await ActivityFacilityWorkflowRepository().getActivityFacilitySystem(
      isar: isar,
      activityFacilityId: _id,
      solutionDesignList: solutionDesign,
      facilitySystemType: facility?.systemType,
      facilitySolutionDesignCode: facility?.solar_solution_design_type,
    );
    final forms = <_FormStep>[];
    final entries =
        solutionDesignBom.where((e) => e.data.systemCode == system).map((e) => e.data.bomForms).firstOrNull ?? const [];
    // The facility's BOM data says which sections apply (`bom_*_applicable`).
    final bomValues = await BomRepository().getInitialFormValues(
      isar: isar,
      activityFacilityId: _id,
      userType: _userType,
    );
    for (final entry in entries) {
      try {
        final r = await bomRouteAndLabel(entry.name);
        if (!isBomSectionApplicable(bomValues, r.applicabilityKey)) continue;
        final filled = await BomRepository().hasBomForSchema(isar: isar, projectId: _id, schemaKey: r.schemaName);
        final action = await BomRepository().resolveBomActionLabel(
          isar: isar,
          projectId: _id,
          schemaKey: r.schemaName,
          origin: FormOrigin.overallSummary,
          isSystemParameters: r.isSystemParameters,
        );
        forms.add(
          _FormStep(
            action: action,
            label: r.label,
            schemaName: r.schemaName,
            pageName: r.pageName,
            system: r.isSystemParameters,
            filled: filled,
          ),
        );
      } catch (_) {
        // A form without a config is skipped, as the old button list did.
      }
    }

    final photos = await InstallationImagesRepository(isar).hasCachedImages(activityFacilityId: _id);
    final warranty = await WarrantyCardRepository(isar).hasCachedFiles(activityFacilityId: _id);
    final handover = await AssetHandoverDocumentRepository(isar).hasCachedFiles(activityFacilityId: _id);
    final certificate = await InstallationCompletionCertificateRepository(isar).hasCachedFiles(activityFacilityId: _id);
    final rej = _rej;
    final fixed = rej == null ? const <FixStep>{} : await _tracker.fixed(_id, rej.tag);
    final saved = rej == null ? const <String>{} : await _tracker.saved(_id, rej.tag);
    var otherCount = 0;
    if (rej != null && rej.flagged.contains(FixStep.report)) {
      try {
        otherCount = (await SendStore(isar).loadOtherFiles(_id, _wf!)).length;
      } catch (_) {}
    }

    if (!mounted || gen != _gen) return;
    setState(() {
      _units = units;
      _forms = forms;
      _system = system;
      _photos = photos;
      _warranty = warranty;
      _handover = handover;
      _certificate = certificate;
      _fixed = fixed;
      _saved = saved;
      _otherCount = otherCount;
      _loading = false;
    });
    // Home's "Continue where you left" and the list card's "Filled" (not
    // for rejected reports).
    if (_rej == null) {
      final steps = _steps();
      unawaited(
        ResumeStore().saveProgress(
          _userType,
          _id,
          steps.where((s) => s.state == FieldReportStepState.done).length,
          steps.length,
        ),
      );
      unawaited(
        ResumeStore().update(
          _userType,
          ResumeEntry(
            activityFacilityId: _id,
            name: InstallationFacts(_wf!).name,
            done: steps.where((s) => s.state == FieldReportStepState.done).length,
            total: steps.length,
          ),
        ),
      );
    }
  }

  /// Opens a step; on a rejected report a step page that returns `true` was
  /// saved again, which counts as fixed for [fix].
  Future<void> _open(PageRouteInfo route, {FixStep? fix}) async {
    final saved = await context.router.push<Object?>(route);
    final rej = _rej;
    if (rej != null && fix != null && saved == true) await _tracker.markFixed(_id, rej.tag, fix);
    if (mounted) _load();
  }

  /// The new unit page (I1b) replaces the old detail → units → media pages.
  /// Rejected: it shows the type's notes and Save comes back here.
  Future<void> _openUnit(_UnitStep u) {
    final fix = ReportRejection.unitStep(u.code);
    return _open(
      FieldUnitStepRoute(
        key: ValueKey(u.code),
        code: u.code,
        fixNotes: _rej == null || fix == null ? null : _rej!.of(fix),
      ),
      fix: fix,
    );
  }

  /// Rejected report: flagged steps are Needs fix until saved again; the
  /// rest were accepted, so they count as done.
  FieldReportStepState _fixState(FixStep step) {
    final rej = _rej!;
    if (!rej.flagged.contains(step)) return FieldReportStepState.done;
    return _fixed.contains(step) ? FieldReportStepState.done : FieldReportStepState.needsFix;
  }

  bool get _reportFlagged => _rej?.flagged.contains(FixStep.report) ?? false;
  bool get _otherFlagged => _rej?.flagged.contains(FixStep.other) ?? false;

  bool _docSaved(String doc) => _saved.contains(FixTracker.docKey(doc));

  /// "Installation Completion Report" rejection: one of its sections
  /// (certificate, handover, other documents) was saved again, so its
  /// checkbox can be ticked.
  bool get _reportSaved => _docSaved('certificate') || _docSaved('handover') || _docSaved('other');

  /// A document of the "Installation Completion Report" section is red until
  /// it is saved again, or until the section's checkbox is ticked (the user
  /// confirmed the section is fixed); unticking turns it red again.
  bool _reportDocRed(String doc) => _reportFlagged && !_reportTicked && !_docSaved(doc);

  /// Other documents are red with the report section while they hold files.
  bool get _otherNeedsFix => _otherCount > 0 && _reportDocRed('other');

  /// Steps still to fix, plus each unticked checkbox: the report section and
  /// notes outside every section are confirmed by their checkbox, not by a
  /// step.
  int get _fixesLeft {
    final rej = _rej;
    if (rej == null) return 0;
    final steps =
        rej.flagged.where((s) => s != FixStep.report && s != FixStep.other && !_fixed.contains(s)).length;
    return steps + (_reportFlagged && !_reportTicked ? 1 : 0) + (_otherFlagged && !_otherTicked ? 1 : 0);
  }

  /// Rectification sites resubmit straight away, as the old summary's Submit
  /// did (its steps are optional); other sites first fix every flagged step.
  bool get _canResubmit => _fixesLeft == 0 || isRectificationSite(_wf);

  /// Old rejected page's resubmit: same checks, the server's completion files
  /// kept, then the I5 sending screens.
  Future<void> _resubmit() async {
    final wf = _wf;
    if (wf == null || _resubmitting || !_canResubmit) return;
    setState(() => _resubmitting = true);
    try {
      final store = SendStore(_isar);
      final check = await store.check(
        activityFacilityId: _id,
        userType: _userType,
        rectification: isRectificationSite(wf),
        systemCode: _system,
      );
      if (!mounted) return;
      if (!check.ok) {
        await _showLocked(_blockedSteps(check));
        return;
      }
      // The old page wrote the completion files (server + added) back before
      // submitting; files saved on the Send step are kept as they are.
      final others = await store.loadOtherFiles(_id, wf);
      if (!mounted) return;
      final st = context.read<LocationBloc>().state;
      await store.saveOtherFiles(
        activityFacilityId: _id,
        files: others,
        latitude: st.latitude?.toString() ?? '',
        longitude: st.longitude?.toString() ?? '',
      );
      if (!mounted) return;
      context.read<ActivityFacilityBloc>().add(ActivityFacilityEvent.addUnSubmitted(wf, _userType));
      final facilityId = wf.activityFacility.facility?.facilityId ?? '';
      context.read<AssetSubmissionBloc>().add(
        AssetSubmissionEvent.submitAll(activityFacilityId: _id, facilityId: facilityId, userType: _userType),
      );
      await _tracker.clear(_id);
      if (!mounted) return;
      await context.router.replace(
        FieldSendProgressRoute(activityFacilityId: _id, facilityId: facilityId, userType: _userType),
      );
    } catch (_) {
      if (mounted) showFieldToast(context, title: context.ui(ReportText.docFailed), tone: FieldTone.error);
    } finally {
      if (mounted) setState(() => _resubmitting = false);
    }
  }

  Widget? _rejectionBanner() {
    final rej = _rej;
    if (rej == null) return null;
    if (!_loading && _fixesLeft == 0) {
      return FieldStatusNote(
        title: context.ui(ReportText.allFixed),
        body: context.ui(ReportText.allFixedBody),
        tone: FieldTone.success,
      );
    }
    return FieldStatusNote(
      title: rej.date == null
          ? context.ui(HomeText.rejected)
          : context.uiArgs(ReportText.rejectedOn, {'date': fieldDateText(rej.date!.toLocal())}),
      body: rej.reason,
      hint: context.ui(ReportText.rejectedHint),
    );
  }

  Widget? _resubmitFooter() {
    if (_rej == null || _loading) return null;
    final left = _fixesLeft;
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      FieldButton(
        label: context.ui(ReportText.resubmit),
        size: FieldButtonSize.md,
        fullWidth: true,
        processing: _resubmitting,
        onPressed: _canResubmit && !_resubmitting ? _resubmit : null,
      ),
      if (left > 0 && !isRectificationSite(_wf)) ...[
        const SizedBox(height: FieldSpace.s2),
        Text(
          left == 1 ? context.ui(ReportText.fixMoreOne) : context.uiArgs(ReportText.fixMore, {'n': left}),
          textAlign: TextAlign.center,
          style: FieldText.caption.copyWith(color: FieldColors.textSecondary),
        ),
      ],
    ]);
  }

  UiText _unitTitle(String code) => switch (code) {
    'BATTERY' => ReportText.batteries,
    'INVERTER' => ReportText.inverters,
    _ => ReportText.panels,
  };

  /// I3 document page; Save and next walks warranty → handover → certificate.
  PageRouteInfo _photoRoute() => FieldPhotoStepRoute(
    activityFacilityId: _id,
    userType: _userType,
    systemType: _system,
    rectification: isRectificationSite(_wf),
    rejection: _rej,
  );

  Future<void> _openDocument(ReportDocument kind) async {
    final saved = await context.router.push<Object?>(
      FieldDocumentStepRoute(
        key: ValueKey(kind),
        kind: kind,
        activityFacilityId: _id,
        userType: _userType,
        // The report section's notes show on the hub, under Other documents.
        fixNotes: kind == ReportDocument.warrantyCard ? _rej?.of(FixStep.warranty) : null,
        // Save and next runs on to Installation Images, as the hub lists it.
        after: _rej == null ? _photoRoute() : null,
      ),
    );
    final rej = _rej;
    if (rej != null && saved == true) {
      if (kind == ReportDocument.warrantyCard) {
        await _tracker.markFixed(_id, rej.tag, FixStep.warranty);
      } else {
        await _tracker.markSaved(_id, rej.tag, FixTracker.docKey(kind.name));
      }
    }
    if (mounted) _load();
  }

  /// Rejected: the certificate and handover are Needs fix under an
  /// "Installation Completion Report" rejection until each is saved again;
  /// the warranty card under a "Warranty Card" one.
  FieldReportStepState _docState(ReportDocument kind, bool filled) {
    if (_rej == null) return _filled(filled);
    if (kind == ReportDocument.warrantyCard) return _fixState(FixStep.warranty);
    return _reportDocRed(kind.name) ? FieldReportStepState.needsFix : FieldReportStepState.done;
  }

  FieldReportStep _step(
    UiText title,
    String subtitle,
    FieldReportStepState state,
    VoidCallback onTap, {
    String? titleText,
  }) => FieldReportStep(
    title: titleText ?? context.ui(title),
    subtitle: subtitle,
    state: state,
    stateLabel: context.ui(switch (state) {
      FieldReportStepState.done => ReportText.done,
      FieldReportStepState.inProgress => ReportText.inProgress,
      FieldReportStepState.notStarted => ReportText.notStarted,
      FieldReportStepState.locked => ReportText.locked,
      FieldReportStepState.needsFix => ReportText.needsFix,
    }),
    onTap: onTap,
  );

  FieldReportStepState _filled(bool v) => v ? FieldReportStepState.done : FieldReportStepState.notStarted;

  /// Steps that are not done yet (other documents are optional, on the hub).
  /// Field staff need only the assets (the unit steps, which come first), as
  /// the old summary and [SendStore.check] ask; a supervisor needs every step.
  List<String> _openBeforeSend(List<FieldReportStep> steps) => [
    for (final (i, st) in steps.indexed)
      if (st.state != FieldReportStepState.done && (_supervisor || i < _units.length)) st.title,
  ];

  bool get _supervisor => _userType == USER_TYPES.SUPERVISOR.name;

  /// Design "Attention" when tapping the locked Send step.
  Future<void> _showLocked(List<String> open) => showFieldModal<void>(
    context,
    builder: (dialogContext) => FieldModal(
      icon: FieldModalIcon.warning,
      iconName: FieldIcons.alert,
      title: context.ui(ReportText.attention),
      meta: context.ui(ReportText.finishFirst),
      body: context.uiArgs(ReportText.stillOpen, {'steps': open.join(', ')}),
      actions: [
        FieldButton(label: context.ui(ReportText.continueText), onPressed: () => Navigator.of(dialogContext).pop()),
      ],
    ),
  );

  /// Nothing is locked any more: the hub's Submit Report waits for the steps.
  List<FieldReportStep> _steps() => _stepsUnlocked();

  /// Final prototype "Submit anyway?" (rectification only): lists the open
  /// steps; true when the user still wants to submit.
  Future<bool> _confirmSubmitAnyway(List<String> open) async {
    final go = await showFieldModal<bool>(
      context,
      builder: (dialogContext) => FieldModal(
        icon: FieldModalIcon.warning,
        iconName: FieldIcons.alert,
        title: context.ui(ReportText.submitAnyway),
        meta: open.length == 1 ? context.ui(ReportText.notDoneOne) : context.uiArgs(ReportText.notDone, {'n': open.length}),
        body: open.join(', '),
        actions: [
          FieldButton(
            label: context.ui(ReportText.goBack),
            variant: FieldButtonVariant.secondary,
            onPressed: () => Navigator.of(dialogContext).pop(false),
          ),
          FieldButton(label: context.ui(ReportText.submit), onPressed: () => Navigator.of(dialogContext).pop(true)),
        ],
      ),
    );
    return go == true;
  }

  /// The old summary's Submit (what the Invoice and Send step did): the same
  /// checks, then the I5 sending screens.
  Future<void> _submitReport() async {
    final wf = _wf;
    if (wf == null || _submitting) return;
    final open = _openBeforeSend(_steps());
    final rectification = isRectificationSite(wf);
    if (open.isNotEmpty) {
      if (!rectification) return;
      if (!await _confirmSubmitAnyway(open) || !mounted) return;
    }
    setState(() => _submitting = true);
    try {
      final check = await SendStore(_isar).check(
        activityFacilityId: _id,
        userType: _userType,
        rectification: rectification,
        systemCode: _system,
      );
      if (!mounted) return;
      if (!check.ok) {
        await _showLocked(_blockedSteps(check));
        return;
      }
      context.read<ActivityFacilityBloc>().add(ActivityFacilityEvent.addUnSubmitted(wf, _userType));
      final facilityId = wf.activityFacility.facility?.facilityId ?? '';
      context.read<AssetSubmissionBloc>().add(
        AssetSubmissionEvent.submitAll(activityFacilityId: _id, facilityId: facilityId, userType: _userType),
      );
      unawaited(ResumeStore().clear(_userType, _id));
      unawaited(ResumeStore().clearProgress(_userType, _id));
      await context.router.replace(
        FieldSendProgressRoute(activityFacilityId: _id, facilityId: facilityId, userType: _userType),
      );
    } catch (_) {
      if (mounted) showFieldToast(context, title: context.ui(ReportText.docFailed), tone: FieldTone.error);
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  /// Step names for the blocks of a failed [SendStore.check].
  List<String> _blockedSteps(SendCheck check) => [
    if (check.blocks.contains(SendBlock.units))
      for (final u in _units) if (u.count == 0) context.ui(_unitTitle(u.code)),
    if (check.blocks.contains(SendBlock.photos)) context.ui(ReportText.photos),
    if (check.blocks.contains(SendBlock.warrantyCard)) context.ui(ReportText.warrantyCard),
    if (check.blocks.contains(SendBlock.handover)) context.ui(ReportText.handover),
    if (check.blocks.contains(SendBlock.certificate)) context.ui(ReportText.certificate),
    ...check.bomMessages.map(context.translate),
  ];

  /// Other documents (optional) sit above Submit Report / Resubmit.
  Widget? _footer() {
    if (_loading) return null;
    final button = _rej != null ? _resubmitFooter() : _submitFooter();
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      OtherDocsCard(
        key: ValueKey('others-$_id'),
        activityFacilityId: _id,
        workflow: _wf!,
        store: SendStore(_isar),
        needsFix: _otherNeedsFix,
        enabled: !_submitting && !_resubmitting,
        onSaved: _othersSaved,
      ),
      if (_reviewerChecks() case final checks?) ...[const SizedBox(height: FieldSpace.s6), checks],
      if (button != null) ...[const SizedBox(height: FieldSpace.s6), button],
    ]);
  }

  /// A change to other documents counts as saving that part of the
  /// "Installation Completion Report" section.
  Future<void> _othersSaved() async {
    final rej = _rej;
    if (rej != null && _reportFlagged) await _tracker.markSaved(_id, rej.tag, FixTracker.docKey('other'));
    if (mounted) _load();
  }

  /// Rejected: the reviewer's notes that belong to no hub step, in red
  /// between Other documents and Resubmit, each kind with a checkbox
  /// labelled with its reason. The "Installation Completion Report" one can
  /// be ticked once one of its sections was saved again; notes outside every
  /// section can be ticked at once.
  Widget? _reviewerChecks() {
    final rej = _rej;
    if (rej == null || (!_reportFlagged && !_otherFlagged)) return null;
    final busy = _resubmitting;
    Widget group(List<ReviewerNote> notes, bool ticked, bool canTick, ValueChanged<bool> onTick, {String? hint}) {
      final reasons = {for (final n in notes) n.text};
      return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        ReviewerNotes(notes),
        const SizedBox(height: FieldSpace.s3),
        FieldCheckbox(
          value: ticked,
          label: reasons.join('; '),
          onChanged: canTick && !busy ? onTick : null,
        ),
        if (hint != null) ...[
          const SizedBox(height: FieldSpace.s1),
          Text(hint, style: FieldText.caption.copyWith(color: FieldColors.textSecondary)),
        ],
      ]);
    }

    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      if (_reportFlagged)
        group(
          rej.of(FixStep.report),
          _reportTicked,
          _reportSaved,
          (v) => setState(() => _reportTicked = v),
          hint: _reportSaved ? null : context.ui(ReportText.tickAfterSave),
        ),
      if (_reportFlagged && _otherFlagged) const SizedBox(height: FieldSpace.s4),
      if (_otherFlagged) group(rej.of(FixStep.other), _otherTicked, true, (v) => setState(() => _otherTicked = v)),
    ]);
  }

  Widget _submitFooter() {
    final left = _openBeforeSend(_steps()).length;
    final rectification = isRectificationSite(_wf);
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      FieldButton(
        label: context.ui(ReportText.submitReport),
        size: FieldButtonSize.md,
        fullWidth: true,
        processing: _submitting,
        onPressed: (left == 0 || rectification) && !_submitting ? _submitReport : null,
      ),
      if (left > 0 && !rectification) ...[
        const SizedBox(height: FieldSpace.s2),
        Text(
          left == 1 ? context.ui(ReportText.finishMoreOne) : context.uiArgs(ReportText.finishMore, {'n': left}),
          textAlign: TextAlign.center,
          style: FieldText.caption.copyWith(color: FieldColors.textSecondary),
        ),
      ],
    ]);
  }

  List<FieldReportStep> _stepsUnlocked() {
    return [
      for (final u in _units)
        _step(
          _unitTitle(u.code),
          unitCountText(context, u.code, u.shownCount),
          _rej != null && ReportRejection.unitStep(u.code) != null
              ? _fixState(ReportRejection.unitStep(u.code)!)
              : u.count > 0
              ? FieldReportStepState.done
              : u.progress > 0 || u.draftCount != null
              ? FieldReportStepState.inProgress
              : FieldReportStepState.notStarted,
          () => _openUnit(u),
        ),
      for (final (i, f) in _forms.indexed)
        _step(
          ReportText.checkList,
          context.ui(f.system ? ReportText.fillReadings : ReportText.checkList),
          _rej != null ? FieldReportStepState.done : _filled(f.filled),
          // Old section label: "{View/Edit | Edit | Fill} {form name}".
          titleText: f.action.isEmpty ? f.label : '${f.action} ${f.label}',
          () => _open(
            FieldFormStepRoute(
              key: ValueKey(f.schemaName),
              form: FormStepRef(schemaName: f.schemaName, title: f.label),
              activityFacilityId: _id,
              userType: _userType,
              next: [for (final n in _forms.skip(i + 1)) FormStepRef(schemaName: n.schemaName, title: n.label)],
            ),
          ),
        ),
      // Old summary order: Completion Certificate, Handover, Warranty Card,
      // Installation Images.
      if (_forms.isNotEmpty) ...[
        _step(
          ReportText.certificate,
          context.ui(ReportText.uploadDoc),
          _docState(ReportDocument.certificate, _certificate),
          () => _openDocument(ReportDocument.certificate),
        ),
        _step(
          ReportText.handover,
          context.ui(ReportText.uploadDoc),
          _docState(ReportDocument.handover, _handover),
          () => _openDocument(ReportDocument.handover),
        ),
        _step(
          ReportText.warrantyCard,
          context.ui(ReportText.uploadDoc),
          _docState(ReportDocument.warrantyCard, _warranty),
          () => _openDocument(ReportDocument.warrantyCard),
        ),
        _step(
          ReportText.photos,
          context.ui(ReportText.photosSub),
          _rej != null ? _fixState(FixStep.photos) : _filled(_photos),
          () => _open(_photoRoute(), fix: FixStep.photos),
        ),
      ],
    ];
  }

  @override
  Widget build(BuildContext context) {
    final header = FieldAppHeader(
      onMenu: () => openSideMenu(context),
      menuLabel: context.ui(ShellText.menu),
      languages: appLanguages(context),
      currentLanguage: currentLanguage(context),
      onLanguageChanged: (code) => switchLanguage(context, code),
      languageLabel: context.ui(ShellText.changeLanguage),
    );
    final wf = _wf;
    if (wf == null) {
      return FieldPageScaffold(header: header, body: const SizedBox.shrink());
    }
    final facts = InstallationFacts(wf);
    final steps = _loading ? const <FieldReportStep>[] : _steps();
    final done = steps.where((s) => s.state == FieldReportStepState.done).length;
    final rectification = isRectificationSite(wf);
    return FieldReportHubScreen(
      header: header,
      title: context.ui(InstallationsText.title),
      onBack: () => context.router.maybePop(),
      backLabel: context.ui(ShellText.back),
      name: facts.name,
      // "DC · 3.5 kWp · Koppal, Kukunoor"; the generic "Solar system" when
      // the plan has no type or capacity.
      subtitle: switch ((solarSystemText(context, facts), facts.place)) {
        (final sys, final place) when sys.isNotEmpty => [sys, place].where((e) => e.isNotEmpty).join(' · '),
        (_, final place) when place.isNotEmpty => context.uiArgs(ReportText.systemPlace, {'place': place}),
        _ => '',
      },
      notice: context.ui(ReportText.saved),
      banner:
          _rejectionBanner() ??
          (rectification ? FieldNotice(context.ui(ReportText.rectification), tone: FieldTone.info) : null),
      progressCaption: context.uiArgs(ReportText.stepsDone, {'n': done, 'm': steps.length}),
      steps: steps,
      onLockedTap: () => _showLocked(_openBeforeSend(_stepsUnlocked())),
      loading: _loading,
      footer: _footer(),
      onRefresh: _load,
      bottomNav: appBottomNav(context, AppNavTab.installations),
    );
  }
}
