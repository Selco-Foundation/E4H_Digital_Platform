import 'dart:async';

import 'package:digit_ui_components/services/location_bloc.dart';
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
import 'document_store.dart';
import 'send_step_page.dart';
import 'send_store.dart';
import 'form_step_page.dart';

/// One MDMS form step (BOM, System Parameters, …) of the installation's system.
class _FormStep {
  const _FormStep({required this.label, required this.schemaName, required this.pageName, required this.system, required this.filled});

  final String label;
  final String schemaName;
  final String pageName;
  final bool system;
  final bool filled;
}

/// Unit type step: units saved on the phone and how far the old flow got.
class _UnitStep {
  const _UnitStep(this.code, this.count, this.progress);

  final String code; // ASSET_TYPES name: BATTERY, INVERTER, PANEL
  final int count;
  final int progress;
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
  bool _invoice = false;
  bool _warranty = false;
  bool _handover = false;
  bool _certificate = false;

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
    for (final t in [ASSET_TYPES.BATTERY, ASSET_TYPES.INVERTER, ASSET_TYPES.PANEL]) {
      final code = t.name.toLowerCase();
      final count =
          await isar.cacheAddNewAssets.where().activityFacilityIdEqualTo(_id).filter().assetTypeEqualTo(code).count();
      final rows = await isar.cacheAssetCounts.where().activityFacilityIdEqualTo(_id).findAll();
      final progress = rows
          .where((r) => r.assetType.trim().toLowerCase() == code)
          .fold<int>(0, (a, r) => (r.progress ?? 0) > a ? r.progress! : a);
      units.add(_UnitStep(t.name, count, progress));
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
    for (final entry in entries) {
      try {
        final r = await bomRouteAndLabel(entry.name);
        final filled = await BomRepository().hasBomForSchema(isar: isar, projectId: _id, schemaKey: r.schemaName);
        forms.add(
          _FormStep(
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
    final invoice = await SendStore(isar).loadInvoice(_id);

    if (!mounted || gen != _gen) return;
    setState(() {
      _units = units;
      _forms = forms;
      _system = system;
      _invoice = invoice.file != null && invoice.number.trim().isNotEmpty;
      _photos = photos;
      _warranty = warranty;
      _handover = handover;
      _certificate = certificate;
      _loading = false;
    });
  }

  Future<void> _open(PageRouteInfo route) async {
    await context.router.push(route);
    if (mounted) _load();
  }

  /// The new unit page (I1b) replaces the old detail → units → media pages.
  Future<void> _openUnit(_UnitStep u) => _open(FieldUnitStepRoute(key: ValueKey(u.code), code: u.code));

  UiText _unitTitle(String code) => switch (code) {
    'BATTERY' => ReportText.batteries,
    'INVERTER' => ReportText.inverters,
    _ => ReportText.panels,
  };

  /// I3 document page; Save and next walks warranty → handover → certificate.
  Future<void> _openDocument(ReportDocument kind) => _open(
    FieldDocumentStepRoute(key: ValueKey(kind), kind: kind, activityFacilityId: _id, userType: _userType),
  );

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

  /// Steps before Send that are not done yet; Send stays locked while any is
  /// open (rectification sites: those steps are optional, so never locked).
  List<String> _openBeforeSend(List<FieldReportStep> steps) => isRectificationSite(_wf)
      ? const []
      : [for (final st in steps.take(steps.length - 1)) if (st.state != FieldReportStepState.done) st.title];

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

  List<FieldReportStep> _steps() {
    final steps = _stepsUnlocked();
    final open = _openBeforeSend(steps);
    if (open.isEmpty) return steps;
    final send = steps.last;
    return [
      ...steps.take(steps.length - 1),
      FieldReportStep(
        title: send.title,
        subtitle: send.subtitle,
        state: FieldReportStepState.locked,
        stateLabel: context.ui(ReportText.locked),
        onTap: send.onTap,
      ),
    ];
  }

  List<FieldReportStep> _stepsUnlocked() {
    return [
      for (final u in _units)
        _step(
          _unitTitle(u.code),
          context.uiArgs(switch (u.code) {
            'BATTERY' => ReportText.batteryCount,
            'INVERTER' => ReportText.inverterCount,
            _ => ReportText.panelCount,
          }, {'n': u.count}),
          u.count > 0
              ? FieldReportStepState.done
              : u.progress > 0
              ? FieldReportStepState.inProgress
              : FieldReportStepState.notStarted,
          () => _openUnit(u),
        ),
      for (final (i, f) in _forms.indexed)
        _step(
          ReportText.checkList,
          context.ui(f.system ? ReportText.fillReadings : ReportText.checkList),
          _filled(f.filled),
          titleText: f.label,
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
      if (_forms.isNotEmpty) ...[
        _step(
          ReportText.photos,
          context.ui(ReportText.photosSub),
          _filled(_photos),
          () => _open(
            FieldPhotoStepRoute(
              activityFacilityId: _id,
              userType: _userType,
              systemType: _system,
              rectification: isRectificationSite(_wf),
            ),
          ),
        ),
        _step(
          ReportText.warrantyCard,
          context.ui(ReportText.uploadDoc),
          _filled(_warranty),
          () => _openDocument(ReportDocument.warrantyCard),
        ),
        _step(
          ReportText.handover,
          context.ui(ReportText.uploadDoc),
          _filled(_handover),
          () => _openDocument(ReportDocument.handover),
        ),
        _step(
          ReportText.certificate,
          context.ui(ReportText.uploadDoc),
          _filled(_certificate),
          () => _openDocument(ReportDocument.certificate),
        ),
      ],
      // I4: invoice, then the old summary's checks and submit.
      _step(
        ReportText.invoiceSend,
        context.ui(ReportText.sendSub),
        _invoice ? FieldReportStepState.done : FieldReportStepState.notStarted,
        () => _open(
          FieldSendStepRoute(
            activityFacilityId: _id,
            userType: _userType,
            systemType: _system,
            rectification: isRectificationSite(_wf),
            units: [for (final u in _units) SendUnitStep(context.ui(_unitTitle(u.code)), done: u.count > 0)],
          ),
        ),
      ),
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
      subtitle: facts.place.isEmpty ? '' : context.uiArgs(ReportText.systemPlace, {'place': facts.place}),
      notice: context.ui(ReportText.saved),
      banner: rectification ? FieldNotice(context.ui(ReportText.rectification), tone: FieldTone.warning) : null,
      progressCaption: context.uiArgs(ReportText.stepsDone, {'n': done, 'm': steps.length}),
      steps: steps,
      onLockedTap: () => _showLocked(_openBeforeSend(_stepsUnlocked())),
      loading: _loading,
      onRefresh: _load,
      bottomNav: appBottomNav(context, AppNavTab.installations),
    );
  }
}
