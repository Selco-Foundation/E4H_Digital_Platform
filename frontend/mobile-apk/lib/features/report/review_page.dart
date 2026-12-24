import 'dart:async';
import 'dart:io';

import 'package:field_ui/field_ui.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:isar_community/isar.dart';

import '../../blocs/activity_facility/activity_facility.dart';
import '../../blocs/activity_facility_bom/activity_facility_bom.dart';
import '../../blocs/app_init/app_init.dart';
import '../../blocs/asset_rejection/asset_rejection.dart';
import '../../blocs/cache_activity_facility_asset/cache_activity_facility_asset.dart';
import '../../blocs/cache_asset/cache_asset.dart';
import '../../blocs/overall_asset_summary/overall_asset_summary.dart';
import '../../blocs/report_type/report_type.dart';
import '../../blocs/selected_activity_facility/selected_activity_facility.dart';
import '../../blocs/user_type/user_type.dart';
import '../../data/nosql/cache_activity_facility_asset.dart';
import '../../model/activity_facility_workflow/activity_facility_workflow.dart';
import '../../model/appconfig/mdmsRequest.dart';
import '../../model/mdms/mdms.dart';
import '../../model/solution_design_type/solution_design_type.dart';
import '../../model/solution_design_type_bom/solution_design_type_bom.dart';
import '../../repositories/activity_facility_workflow_repo.dart';
import '../../repositories/app_init_repo.dart';
import '../../repositories/dynamic_form_repo.dart';
import '../../router/app_router.dart';
import '../../utils/app_logger.dart';
import '../../utils/envConfig.dart' as env;
import '../../utils/extensions.dart';
import '../../utils/i18_key_constants.dart' as i18;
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
import 'file_viewer_page.dart';
import 'form_schema.dart';
import 'form_store.dart';
import 'form_values_view.dart';
import 'photo_store.dart';
import 'reject_sheet.dart';
import '../installations/installation_card_view.dart';
import '../installations/report_download.dart' show kReportPdfType;
import 'rejection.dart';
import 'report_labels.dart';
import 'reviewer_notes.dart';
import 'send_store.dart';
import 'unit_store.dart';

/// A file of the report with its phone copy (null while not downloaded).
class _ReviewFile {
  const _ReviewFile(this.path, this.name, {this.pdf = false, this.file});

  final String path;
  final String name;
  final bool pdf;
  final File? file;
}

class _ReviewUnits {
  const _ReviewUnits(this.code, this.data, this.unitPhotos, this.groupPhotos);

  final String code; // BATTERY, INVERTER, PANEL
  final UnitStepData data;
  final List<File?> unitPhotos;
  final List<_ReviewFile> groupPhotos;
}

class _ReviewForm {
  const _ReviewForm(this.title, this.form);

  final String title;
  final LoadedForm? form;
}

class _ReviewPhotos {
  const _ReviewPhotos(this.group, this.photos);

  final PhotoGroup group;
  final List<_ReviewFile> photos;
}

/// I8: read-only summary of a submitted report (old inbox summary). From
/// For Review, "Add More Details" opens the report hub as supervisor, whose
/// Send submits to QC as before. Approved and later records open it without
/// the button, as the old page hid it.
@RoutePage(name: 'FieldReviewRoute')
class ReviewPage extends StatefulWidget {
  const ReviewPage({super.key, this.canEdit = true});

  /// Shows "Add More Details" (the record is waiting for this user's review).
  final bool canEdit;

  @override
  State<ReviewPage> createState() => _ReviewPageState();
}

class _ReviewPageState extends State<ReviewPage> {
  ActivityFacilityWorkflow? _wf;
  late final String _userType;

  /// Set when the report was sent back: the banner and reviewer notes.
  ReportRejection? _rej;
  bool _loading = true;
  int _gen = 0;

  List<_ReviewUnits> _units = const [];
  List<_ReviewForm> _forms = const [];
  List<_ReviewPhotos> _photos = const [];
  Map<ReportDocument, List<_ReviewFile>> _docs = const {};
  List<_ReviewFile> _other = const [];

  /// The report PDF the server makes on each submit (INSTALLATION_REPORT_BOM),
  /// listed as the old summary did under "Installation Completion Report".
  List<_ReviewFile> _reportPdf = const [];
  InvoiceData? _invoice;
  _ReviewFile? _invoiceFile;

  final _subs = <StreamSubscription<dynamic>>[];
  Timer? _debounce;
  final _files = <String, File?>{};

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
    _rej = readRejection(_wf!);
    _startOldSetup();
    // The server's report lands on the phone a moment later: reload then.
    _subs
      ..add(context.read<CacheAssetBloc>().stream.listen((_) => _reloadSoon()))
      ..add(context.read<ActivityFacilityBloc>().stream.listen((_) => _reloadSoon()))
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

  /// Same setup as the old inbox summary: brings the submitted report
  /// (units, files, forms) onto the phone.
  void _startOldSetup() {
    final wf = _wf!;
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
    _debounce = Timer(const Duration(milliseconds: 400), _load);
  }

  /// Paths whose file is not on the phone yet; fetched after the page shows.
  final Set<String> _toFetch = {};

  /// The file if already fetched, without waiting: the page shows first and
  /// thumbnails fill in as they arrive (a sent report's photos are on the
  /// server, and fetching them one by one kept a blank spinner for ~30 s).
  Future<File?> _fileOfNow(String path) async {
    final f = _files[path];
    if (f == null && !_files.containsKey(path)) _toFetch.add(path);
    return f;
  }

  Future<void> _fetchFiles(int gen) async {
    final paths = _toFetch.toList();
    _toFetch.clear();
    if (paths.isEmpty) return;
    const batch = 4;
    for (var i = 0; i < paths.length; i += batch) {
      await Future.wait(paths.skip(i).take(batch).map(_fileOf));
      if (!mounted || gen != _gen) return;
    }
    if (mounted && gen == _gen) await _load(fetchFiles: false);
  }

  Future<File?> _fileOf(String path) async {
    if (_files.containsKey(path) && _files[path] != null) return _files[path];
    File? f;
    try {
      f = await getCachedFile(path);
    } catch (_) {
      f = null;
    }
    _files[path] = f;
    return f;
  }

  Future<void> _load({bool fetchFiles = true}) async {
    if (_wf == null) return;
    final gen = ++_gen;
    _toFetch.clear();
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

    try {
      final unitStore = UnitStore(isar);
      final units = <_ReviewUnits>[];
      for (final t in [ASSET_TYPES.BATTERY, ASSET_TYPES.INVERTER, ASSET_TYPES.PANEL]) {
        final data = await unitStore.load(_id, t.name.toLowerCase());
        units.add(
          _ReviewUnits(
            t.name,
            data,
            [for (final u in data.units) u.photoPath == null ? null : await _fileOfNow(u.photoPath!)],
            [
              for (final p in data.photos)
                _ReviewFile(p.path, p.name, file: await _fileOfNow(p.path)),
            ],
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
      final forms = <_ReviewForm>[];
      final entries =
          solutionDesignBom.where((e) => e.data.systemCode == system).map((e) => e.data.bomForms).firstOrNull ??
          const [];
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
          LoadedForm? form;
          try {
            form = await FormStore(isar).load(schemaName: r.schemaName, activityFacilityId: _id, userType: _userType);
          } catch (e) {
            AppLogger.instance.info('review form load failed (${r.schemaName}): $e');
          }
          forms.add(_ReviewForm(r.label, form));
        } catch (_) {
          // A form without a config is skipped, as the old button list did.
        }
      }

      final photoStore = PhotoStore(isar);
      final groups = await photoStore.groups(system);
      final saved = await photoStore.load(_id);
      final photos = <_ReviewPhotos>[
        for (final g in groups)
          _ReviewPhotos(g, [
            for (final (i, p) in (saved[g.code] ?? const <StoredPhoto>[]).indexed)
              _ReviewFile(p.path, '${g.title} ${i + 1}', file: await _fileOfNow(p.path)),
          ]),
      ];

      final docStore = DocumentStore(isar);
      final docs = <ReportDocument, List<_ReviewFile>>{};
      for (final kind in ReportDocument.values) {
        docs[kind] = [for (final d in await docStore.load(kind, _id)) await _docFile(d)];
      }
      final sendStore = SendStore(isar);
      final other = [for (final d in await sendStore.loadOtherFiles(_id, _wf!)) await _docFile(d)];
      final reportPdf = [
        for (final d in _wf!.workflow?.documents ?? const [])
          if ((d.documentType ?? '').toUpperCase() == kReportPdfType && (d.fileStore ?? '').isNotEmpty)
            _ReviewFile(d.fileStore!, '${kReportPdfType.replaceAll('_', ' ')}.pdf', pdf: true),
      ];
      final invoice = await sendStore.loadInvoice(_id);
      final invoiceFile = invoice.file == null ? null : await _docFile(invoice.file!);

      if (!mounted || gen != _gen) return;
      setState(() {
        _units = units;
        _forms = forms;
        _photos = photos;
        _docs = docs;
        _other = other;
        _reportPdf = reportPdf;
        _invoice = invoice;
        _invoiceFile = invoiceFile;
        _loading = false;
      });
      if (fetchFiles) unawaited(_fetchFiles(gen));
    } catch (e) {
      AppLogger.instance.info('review load failed: $e');
      if (mounted && gen == _gen) setState(() => _loading = false);
    }
  }

  Future<_ReviewFile> _docFile(StoredDocument d) async =>
      _ReviewFile(d.path, d.name, pdf: d.pdf, file: d.pdf ? null : await _fileOfNow(d.path));

  void _openFile(_ReviewFile f) {
    openReportFile(context, path: f.file?.path ?? f.path, name: f.name, pdf: f.pdf);
  }

  /// Old "Add More Details": the supervisor completes the report in the hub.
  Future<void> _addMoreDetails() async {
    context.read<ReportTypeBloc>().add(const ReportTypeEvent.typeSelected('inbox'));
    context.read<CacheActivityFacilityAssetBloc>().add(
      CacheActivityFacilityAssetEvent.add(CacheActivityFacilityAsset(activityFacilityId: _id)),
    );
    await context.router.push(const FieldReportHubRoute());
    if (mounted) _load();
  }

  /// Old send-back (asset summary's Reject): a supervisor reviewing a field
  /// staff report sends it back for one unit type, with reasons.
  bool get _canReject => widget.canEdit && _userType == USER_TYPES.SUPERVISOR.name;
  bool _rejecting = false;

  Future<List<(String, String)>> _rejectReasons() async {
    try {
      final docs = await AppInitRepo().searchRejectionReasons(
        MdmsRequestModel(
          mdmsCriteria: MdmsCriteriaModel(
            tenantId: env.envConfig.variables.tenantId,
            schemaCode: 'Installation.RejectionReasons',
            moduleDetails: [],
          ),
        ),
        useCacheRead: true,
      );
      if (!mounted) return const [];
      return [
        for (final d in docs)
          if (d.isActive && d.data.name.trim().isNotEmpty) (d.data.name, context.translate(d.data.name)),
      ];
    } catch (e) {
      AppLogger.instance.info('Rejection reasons failed: $e');
      return const [];
    }
  }

  Future<void> _reject(String unitCode) async {
    if (_rejecting || _wf == null) return;
    final reasons = await _rejectReasons();
    if (!mounted) return;
    final picked = await showRejectSheet(context, unitTitle: context.ui(_unitTitle(unitCode)), reasons: reasons);
    if (picked == null || picked.isEmpty || !mounted) return;
    final tx = rejectTransaction(activityFacilityId: _id, unitCode: unitCode, reasons: picked);
    await _sendRejection(tx);
  }

  /// Sends through the old RejectionBloc (background service), with a
  /// loading box until it ends; on failure, Try again or Back.
  Future<void> _sendRejection(Map<String, dynamic> tx, {bool retry = false}) async {
    final bloc = context.read<RejectionBloc>();
    setState(() => _rejecting = true);
    final done = bloc.stream.firstWhere((st) => st.maybeWhen(success: () => true, failure: (_) => true, orElse: () => false));
    bloc.add(RejectionEvent.submitRejection(activityFacilityId: _id, userType: _userType, transactions: [tx], isRetry: retry));
    final navigator = Navigator.of(context, rootNavigator: true);
    unawaited(
      showFieldModal<void>(
        context,
        dismissible: false,
        builder: (_) => PopScope(canPop: false, child: FieldLoadingModal(text: context.ui(ReportText.rejectSending))),
      ),
    );
    final result = await done;
    navigator.pop();
    bloc.add(const RejectionEvent.dismiss());
    if (!mounted) return;
    setState(() => _rejecting = false);
    final ok = result.maybeWhen(success: () => true, orElse: () => false);
    if (ok) {
      showFieldToast(context, title: context.ui(ReportText.rejectSent), tone: FieldTone.success);
      await context.router.maybePop();
      return;
    }
    final again = await showFieldModal<bool>(
      context,
      builder: (dialogContext) => FieldModal(
        icon: FieldModalIcon.warning,
        iconName: FieldIcons.alert,
        title: context.ui(ReportText.rejectFailed),
        body: context.ui(ReportText.rejectFailedBody),
        actions: [
          FieldButton(
            label: context.ui(ReportText.rejectBack),
            variant: FieldButtonVariant.secondary,
            onPressed: () => Navigator.of(dialogContext).pop(false),
          ),
          FieldButton(label: context.ui(InstallationsText.retry), onPressed: () => Navigator.of(dialogContext).pop(true)),
        ],
      ),
    );
    if (again == true && mounted) await _sendRejection(tx, retry: true);
  }

  // ---- Sections ----

  String _none() => context.ui(ReportText.reviewNone);

  Widget _empty() => Text(_none(), style: FieldText.caption.copyWith(color: FieldColors.textSecondary));

  UiText _unitTitle(String code) => switch (code) {
    'BATTERY' => ReportText.batteries,
    'INVERTER' => ReportText.inverters,
    _ => ReportText.panels,
  };

  UiText _unitN(String code) => switch (code) {
    'BATTERY' => ReportText.batteryN,
    'INVERTER' => ReportText.inverterN,
    _ => ReportText.panelN,
  };

  UiText _groupPhotosTitle(String code) => switch (code) {
    'BATTERY' => ReportText.photosOfBatteries,
    'INVERTER' => ReportText.photosOfInverters,
    _ => ReportText.photosOfPanels,
  };

  String _v(String? s) => s == null || s.trim().isEmpty ? '—' : s.trim();

  Widget _unitsCard(_ReviewUnits u) {
    final d = u.data;
    final title = context.ui(_unitTitle(u.code));
    final shared = <(String, String)>[
      (context.ui(ReportText.make), _v(d.brand)),
      (context.ui(ReportText.warranty), _v(warrantyYearsText(context, d.warranty))),
      if (u.code == 'BATTERY') (context.ui(ReportText.batteryType), _v(d.batteryType)),
    ];
    return FieldSectionCard(
      icon: null,
      divider: false,
      title: title,
      collapsible: true,
      initiallyOpen: false,
      trailing: FieldChip(unitCountText(context, u.code, d.units.length), tone: FieldChipTone.count),
      child: d.units.isEmpty && !_canReject
          ? _empty()
          : Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              if (d.units.isEmpty) _empty() else FieldKeyValues(shared),
              for (var i = 0; i < d.units.length; i++) ...[
                const SizedBox(height: FieldSpace.s3),
                Text(context.uiArgs(_unitN(u.code), {'n': i + 1}), style: FieldText.body10),
                const SizedBox(height: FieldSpace.s1),
                FieldKeyValues([
                  (context.ui(ReportText.serialNumber), _v(d.units[i].serial)),
                  (context.ui(ReportText.capacity), _v(d.units[i].capacity)),
                ]),
                if (u.unitPhotos[i] != null || d.units[i].photoPath != null)
                  FieldFileList(
                    files: [
                      u.unitPhotos[i] == null
                          ? FieldPhotoItem.file(name: context.uiArgs(_unitN(u.code), {'n': i + 1}), icon: FieldIcons.camera)
                          : FieldPhotoItem(
                            image: FileImage(u.unitPhotos[i]!),
                            name: context.uiArgs(_unitN(u.code), {'n': i + 1}),
                          ),
                    ],
                    onOpen: (_) => _openFile(
                      _ReviewFile(
                        d.units[i].photoPath!,
                        context.uiArgs(_unitN(u.code), {'n': i + 1}),
                        file: u.unitPhotos[i],
                      ),
                    ),
                  ),
              ],
              if (u.groupPhotos.isNotEmpty) ...[
                const SizedBox(height: FieldSpace.s4),
                Text(context.ui(_groupPhotosTitle(u.code)), style: FieldText.body10),
                const SizedBox(height: FieldSpace.s2),
                _tiles(u.groupPhotos),
              ],
              if (_canReject) ...[
                const SizedBox(height: FieldSpace.s4),
                FieldButton(
                  label: context.ui(ReportText.reject),
                  variant: FieldButtonVariant.secondary,
                  size: FieldButtonSize.md,
                  fullWidth: true,
                  processing: _rejecting,
                  onPressed: _rejecting ? null : () => _reject(u.code),
                ),
              ],
            ],
          ),
    );
  }

  Widget _tiles(List<_ReviewFile> files) => FieldPhotoTiles(
    photos: [for (final f in files) f.file == null ? null : FileImage(f.file!)],
    slots: 0,
    readOnly: true,
    onAdd: null,
    onRemove: null,
    onReplace: null,
    onOpen: (i) => _openFile(files[i]),
    addLabel: '',
    removeLabel: '',
    replaceLabel: '',
    photoLabel: context.ui(ReportText.photoN),
  );

  String? _t(String? key) => key == null || key.isEmpty ? null : context.translate(key);

  Widget _formCard(_ReviewForm r) {
    final form = r.form;
    final groups = form?.schema.groups.where((g) => g.visibleFields.isNotEmpty).toList() ?? const <FormGroupDef>[];
    return FieldSectionCard(
      icon: null,
      divider: false,
      title: r.title,
      collapsible: true,
      initiallyOpen: false,
      child: form == null || form.values.isEmpty
          ? _empty()
          : Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              for (final (i, g) in groups.indexed) ...[
                if (i > 0) const SizedBox(height: FieldSpace.s4),
                if ((_t(g.title) ?? '').isNotEmpty) ...[
                  Text(_t(g.title)!, style: FieldText.body10),
                  const SizedBox(height: FieldSpace.s1),
                ],
                FormValuesView(fields: g.visibleFields, values: form.values),
              ],
            ],
          ),
    );
  }

  Widget _photoCard(_ReviewPhotos p) {
    final have = p.photos.length;
    return FieldSectionCard(
      icon: null,
      divider: false,
      title: p.group.title,
      collapsible: true,
      initiallyOpen: false,
      trailing: have >= p.group.need
          ? FieldChip(context.ui(ReportText.done), tone: FieldChipTone.success)
          : FieldChip(context.uiArgs(ReportText.needsN, {'n': p.group.need - have}), tone: FieldChipTone.warning),
      child: p.photos.isEmpty ? _empty() : _tiles(p.photos),
    );
  }

  Widget _filesCard(String title, List<_ReviewFile> files, {List<(String, String)> pairs = const []}) {
    return FieldSectionCard(
      icon: null,
      divider: false,
      title: title,
      collapsible: true,
      initiallyOpen: false,
      child: files.isEmpty && pairs.isEmpty
          ? _empty()
          : Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              if (pairs.isNotEmpty) FieldKeyValues(pairs),
              FieldFileList(
                files: [
                  for (final f in files)
                    f.file != null
                        ? FieldPhotoItem(image: FileImage(f.file!), name: f.name)
                        : FieldPhotoItem.file(name: f.name, icon: FieldIcons.file),
                ],
                onOpen: (i) => _openFile(files[i]),
              ),
            ],
          ),
    );
  }

  Widget _heading(UiText text) => Padding(
    padding: const EdgeInsets.only(top: FieldSpace.s6, bottom: FieldSpace.s2),
    child: FieldSectionHeading(context.ui(text)),
  );

  List<Widget> _gap(Iterable<Widget> cards) => [
    for (final (i, c) in cards.indexed) ...[if (i > 0) const SizedBox(height: FieldSpace.s3), c],
  ];

  /// Red "Rejected on <date>" note with the reason and every reviewer note,
  /// as the old view-only rejected page listed them.
  Widget? _rejection() {
    final rej = _rej;
    if (rej == null) return null;
    final notes = [for (final l in rej.notes.values) ...l];
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      FieldStatusNote(
        title: rej.date == null
            ? context.ui(HomeText.rejected)
            : context.uiArgs(ReportText.rejectedOn, {'date': fieldDateText(rej.date!.toLocal())}),
        body: rej.reason,
      ),
      if (notes.isNotEmpty) ...[const SizedBox(height: FieldSpace.s3), ReviewerNotes(notes)],
    ]);
  }

  Widget _info(InstallationFacts f) {
    final start = f.start;
    return FieldInstallationInfo(
      name: f.name,
      place: f.place,
      details: [
        if (f.system.isNotEmpty || f.systemType.isNotEmpty)
          (context.ui(InstallationsText.solarSystem), solarSystemText(context, f)),
        if (f.state.isNotEmpty) (context.ui(InstallationsText.state), f.state),
        if (start != null) (context.ui(InstallationsText.startDate), fieldDateText(start)),
      ],
    );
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
    if (wf == null) return FieldPageScaffold(header: header, body: const SizedBox.shrink());
    final invoice = _invoice;
    final invoiceNumber = invoice?.number.trim() ?? '';
    return FieldPageScaffold(
      header: header,
      bottomNav: appBottomNav(context, AppNavTab.installations),
      onRefresh: _load,
      footer:
          widget.canEdit && !_loading
              ? FieldButton(
                label: context.translate(i18.inboxAssetSummary.addMoreDetails),
                size: FieldButtonSize.md,
                fullWidth: true,
                onPressed: _addMoreDetails,
              )
              : null,
      body: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          FieldPageTitle(
            context.translate(i18.inboxAssetSummary.summaryOverview),
            onBack: () => context.router.maybePop(),
            backLabel: context.ui(ShellText.back),
          ),
          const SizedBox(height: FieldSpace.s4),
          _info(InstallationFacts(wf)),
          if (_rejection() case final note?) ...[const SizedBox(height: FieldSpace.s3), note],
          if (widget.canEdit) ...[
            const SizedBox(height: FieldSpace.s3),
            FieldNotice(context.ui(ReportText.reviewHint), tone: FieldTone.info),
          ],
          if (_loading)
            Padding(
              padding: const EdgeInsets.all(FieldSpace.s8),
              child: Center(
                child: Column(
                  children: [
                    const FieldSpinner(),
                    const SizedBox(height: FieldSpace.s3),
                    Text(context.ui(ReportText.loadingReport), style: FieldText.caption),
                  ],
                ),
              ),
            )
          else ...[
            _heading(ReportText.reviewUnits),
            ..._gap(_units.map(_unitsCard)),
            if (_forms.isNotEmpty) ...[_heading(ReportText.reviewForms), ..._gap(_forms.map(_formCard))],
            if (_photos.isNotEmpty) ...[_heading(ReportText.photos), ..._gap(_photos.map(_photoCard))],
            _heading(ReportText.reviewDocuments),
            ..._gap([
              if (_reportPdf.isNotEmpty) _filesCard(context.ui(ReportText.otherDocsStep), _reportPdf),
              _filesCard(context.ui(ReportText.warrantyCard), _docs[ReportDocument.warrantyCard] ?? const []),
              _filesCard(context.ui(ReportText.handover), _docs[ReportDocument.handover] ?? const []),
              _filesCard(context.ui(ReportText.certificate), _docs[ReportDocument.certificate] ?? const []),
              if (invoiceNumber.isNotEmpty || _invoiceFile != null)
                _filesCard(
                  context.ui(ReportText.invoice),
                  [if (_invoiceFile != null) _invoiceFile!],
                  pairs: [if (invoiceNumber.isNotEmpty) (context.ui(ReportText.invoiceNumber), invoiceNumber)],
                ),
              _filesCard(context.ui(ReportText.otherDocs), _other),
            ]),
          ],
        ],
      ),
    );
  }
}
