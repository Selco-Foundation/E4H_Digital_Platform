import 'dart:async';
import 'dart:io';

import 'package:digit_ui_components/services/location_bloc.dart';
import 'package:field_ui/field_ui.dart';
import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../blocs/activity_facility/activity_facility.dart';
import '../../blocs/asset_submission/asset_submission.dart';
import '../../blocs/selected_activity_facility/selected_activity_facility.dart';
import '../../model/activity_facility_workflow/activity_facility_workflow.dart';
import '../../router/app_router.dart';
import '../../utils/app_logger.dart';
import '../../utils/document_upload_validation.dart';
import '../../utils/extensions.dart';
import '../../utils/utils.dart';
import '../i18n/report_text.dart';
import '../i18n/shell_text.dart';
import '../i18n/ui_text.dart';
import '../shell/app_languages.dart';
import '../shell/bottom_nav.dart';
import '../shell/side_menu.dart';
import 'document_store.dart';
import 'file_viewer_page.dart';
import 'report_photo.dart';
import 'send_store.dart';
import '../home/resume_store.dart';
import 'rejection.dart';
import 'reviewer_notes.dart';

/// A unit step as the hub shows it, for the "Still open" list.
class SendUnitStep {
  const SendUnitStep(this.title, {required this.done});

  final String title;
  final bool done;
}

/// Design "Invoice and Send" (I4) without the completion code (dropped by
/// decision): manufacturer invoice file + number (required outside
/// rectification), optional other documents (old summary upload), then the
/// old summary's checks and submit. Sending progress and results still use
/// the old overlay and success page until I5.
@RoutePage(name: 'FieldSendStepRoute')
class SendStepPage extends StatefulWidget {
  const SendStepPage({
    super.key,
    required this.activityFacilityId,
    required this.userType,
    required this.systemType,
    this.rectification = false,
    this.units = const [],
    this.fixNotes,
    this.store,
  });

  final String activityFacilityId;
  final String userType;
  final String systemType;
  final bool rectification;
  final List<SendUnitStep> units;

  /// Rejected report (I6): reviewer notes outside units and photos (forms,
  /// documents, completion report). The screen then only saves: the invoice
  /// is optional and Save returns to the hub with `true`; the hub resubmits.
  final List<ReviewerNote>? fixNotes;
  final SendStore? store;

  @override
  State<SendStepPage> createState() => _SendStepPageState();
}

class _SendStepPageState extends State<SendStepPage> {
  late final SendStore _store = widget.store ?? SendStore(context.read<ActivityFacilityBloc>().isar);
  final _number = TextEditingController();

  ActivityFacilityWorkflow? _wf;
  StoredDocument? _invoice;
  List<StoredDocument> _others = const [];
  final Map<String, File?> _local = {};
  bool _loading = true;
  bool _saving = false;

  /// Set once the invoice is saved on the way out, so the pop goes through.
  bool _leaving = false;

  /// 'invoice' or 'others' while a file is being prepared.
  String? _picking;

  bool get _invoiceRequired => !widget.rectification && widget.fixNotes == null;

  bool get _invoiceDone => _invoice != null && _number.text.trim().isNotEmpty;

  @override
  void initState() {
    super.initState();
    _wf = context.read<SelectedActivityFacilityBloc>().state.whenOrNull(selected: (wf) => wf);
    context.read<LocationBloc>()
      ..add(const LocationEvent.requestPermission())
      ..add(const LocationEvent.requestService());
    context.read<AssetSubmissionBloc>().add(AssetSubmissionEvent.watch(widget.activityFacilityId));
    _number.addListener(() => setState(() {}));
    _load();
  }

  @override
  void dispose() {
    _number.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    var invoice = const InvoiceData();
    var others = const <StoredDocument>[];
    try {
      invoice = await _store.loadInvoice(widget.activityFacilityId);
      if (_wf != null) others = await _store.loadOtherFiles(widget.activityFacilityId, _wf!);
    } catch (e) {
      AppLogger.instance.info('send step load failed: $e');
    }
    for (final f in [if (invoice.file != null) invoice.file!, ...others]) {
      if (!f.pdf) _local[f.path] = await _fileOf(f.path);
    }
    if (!mounted) return;
    setState(() {
      _invoice = invoice.file;
      _number.text = invoice.number;
      _others = others;
      _loading = false;
    });
  }

  Future<File?> _fileOf(String path) async {
    try {
      return await getCachedFile(path);
    } catch (_) {
      return null;
    }
  }

  // ---- Files ----

  /// Take photo / Upload from phone / Upload PDF; returns up to [max] files.
  Future<List<StoredDocument>> _pickFiles(String title, int max) async {
    final source = await showFieldPhotoSourceSheet(
      context,
      title: title,
      cameraText: context.ui(ReportText.takePhoto),
      cameraHint: context.ui(ReportText.takePhotoSub),
      galleryText: context.ui(ReportText.uploadPhoto),
      galleryHint: context.ui(ReportText.uploadPhotoSub),
      fileText: context.ui(ReportText.docUploadPdf),
      fileHint: context.ui(ReportText.docUploadPdfSub),
    );
    if (source == null || !mounted) return const [];
    final List<StoredDocument> picked;
    if (source == FieldPhotoSource.file) {
      final result = await FilePicker.platform.pickFiles(
        type: FileType.custom,
        allowedExtensions: const ['pdf'],
        allowMultiple: max > 1,
      );
      picked = [];
      for (final f in result?.files ?? const <PlatformFile>[]) {
        final path = f.path;
        if (path == null || path.isEmpty) continue;
        if (extensionOfFileName(f.name) != 'pdf' && extensionOfFileName(path) != 'pdf') continue;
        picked.add(StoredDocument(path: await copyFileToLocalDir(File(path)), name: f.name, pdf: true));
      }
    } else {
      final paths = await takeReportPhotos(context, source, max: max);
      picked = [for (final p in paths) StoredDocument(path: p, name: p.split('/').last, pdf: false)];
    }
    final ok = <StoredDocument>[];
    var tooBig = false;
    for (final f in picked.take(max)) {
      if (await File(f.path).length() > documentUploadMaxFileSizeBytes) {
        tooBig = true;
        continue;
      }
      if (!f.pdf) _local[f.path] = File(f.path);
      ok.add(f);
    }
    if (tooBig && mounted) showFieldToast(context, title: context.ui(ReportText.docMaxSize), tone: FieldTone.error);
    return ok;
  }

  Future<void> _addInvoice() async {
    setState(() => _picking = 'invoice');
    try {
      final files = await _pickFiles(context.ui(ReportText.invoiceFile), 1);
      if (mounted && files.isNotEmpty) setState(() => _invoice = files.first);
    } catch (e) {
      AppLogger.instance.info('invoice pick failed: $e');
      if (mounted) showFieldToast(context, title: context.ui(ReportText.docFailed), tone: FieldTone.error);
    } finally {
      if (mounted) setState(() => _picking = null);
    }
  }

  Future<void> _addOther() async {
    setState(() => _picking = 'others');
    try {
      final files = await _pickFiles(context.ui(ReportText.otherDocs), 10);
      if (mounted && files.isNotEmpty) setState(() => _others = [..._others, ...files]);
    } catch (e) {
      AppLogger.instance.info('other docs pick failed: $e');
      if (mounted) showFieldToast(context, title: context.ui(ReportText.docFailed), tone: FieldTone.error);
    } finally {
      if (mounted) setState(() => _picking = null);
    }
  }

  void _open(StoredDocument f) =>
      openReportFile(context, path: _local[f.path]?.path ?? f.path, name: f.name, pdf: f.pdf);

  FieldPhotoItem _item(StoredDocument f) =>
      f.pdf || _local[f.path] == null
          ? FieldPhotoItem.file(name: f.name, icon: f.pdf ? FieldIcons.fileText : FieldIcons.camera)
          : FieldPhotoItem(image: FileImage(_local[f.path]!), name: f.name);

  // ---- Send ----

  Future<(String, String)?> _location() async {
    final loc = context.read<LocationBloc>();
    var s = loc.state;
    if (s.latitude == null || s.longitude == null) {
      try {
        s = await loc.stream
            .firstWhere((x) => x.latitude != null && x.longitude != null)
            .timeout(const Duration(seconds: 10));
      } catch (_) {
        if (mounted) showFieldToast(context, title: context.ui(ReportText.noLocation), tone: FieldTone.error);
        return null;
      }
    }
    return (s.latitude.toString(), s.longitude.toString());
  }

  /// Saves the invoice and other files so leaving the screen keeps them.
  Future<(String, String)?> _saveLocal({bool waitForLocation = true}) async {
    (String, String)? loc;
    if (waitForLocation) {
      loc = await _location();
    } else {
      // Leaving: save at once with whatever location is known.
      final st = context.read<LocationBloc>().state;
      loc = (st.latitude?.toString() ?? '', st.longitude?.toString() ?? '');
    }
    if (loc == null) return null;
    await _store.saveInvoice(
      activityFacilityId: widget.activityFacilityId,
      userType: widget.userType,
      invoice: InvoiceData(file: _invoice, number: _number.text),
      latitude: loc.$1,
      longitude: loc.$2,
    );
    await _store.saveOtherFiles(
      activityFacilityId: widget.activityFacilityId,
      files: _others,
      latitude: loc.$1,
      longitude: loc.$2,
    );
    return loc;
  }

  List<String> _openSteps(SendCheck check) {
    final open = <String>[];
    if (check.blocks.contains(SendBlock.units)) {
      final notDone = widget.units.where((u) => !u.done).map((u) => u.title).toList();
      open.addAll(notDone.isNotEmpty ? notDone : widget.units.map((u) => u.title));
    }
    if (check.blocks.contains(SendBlock.photos)) open.add(context.ui(ReportText.photos));
    if (check.blocks.contains(SendBlock.warrantyCard)) open.add(context.ui(ReportText.warrantyCard));
    if (check.blocks.contains(SendBlock.handover)) open.add(context.ui(ReportText.handover));
    if (check.blocks.contains(SendBlock.certificate)) open.add(context.ui(ReportText.certificate));
    open.addAll(check.bomMessages.map(context.translate));
    return open;
  }

  Future<void> _showAttention(List<String> open) => showFieldModal<void>(
    context,
    builder:
        (dialogContext) => FieldModal(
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

  Future<void> _send() async {
    final wf = _wf;
    if (_saving || wf == null) return;
    setState(() => _saving = true);
    try {
      final loc = await _saveLocal();
      if (loc == null || !mounted) return;
      final check = await _store.check(
        activityFacilityId: widget.activityFacilityId,
        userType: widget.userType,
        rectification: widget.rectification,
        systemCode: widget.systemType,
      );
      if (!mounted) return;
      if (!check.ok) {
        await _showAttention(_openSteps(check));
        return;
      }
      // Same submit as the old summary.
      context.read<ActivityFacilityBloc>().add(ActivityFacilityEvent.addUnSubmitted(wf, widget.userType));
      final facilityId = wf.activityFacility.facility?.facilityId ?? '';
      context.read<AssetSubmissionBloc>().add(
        AssetSubmissionEvent.submitAll(
          activityFacilityId: wf.activityFacility.id,
          facilityId: facilityId,
          userType: widget.userType,
        ),
      );
      unawaited(ResumeStore().clear(widget.userType, wf.activityFacility.id));
      // I5: sending, then sent / not sent.
      _leaving = true;
      await context.router.replace(
        FieldSendProgressRoute(
          activityFacilityId: wf.activityFacility.id,
          facilityId: facilityId,
          userType: widget.userType,
        ),
      );
    } catch (e) {
      AppLogger.instance.info('send failed: $e');
      if (mounted) showFieldToast(context, title: context.ui(ReportText.docFailed), tone: FieldTone.error);
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  /// Fix mode: save the files and go back to the hub, which resubmits.
  Future<void> _saveFix() async {
    if (_saving) return;
    setState(() => _saving = true);
    try {
      final loc = await _saveLocal();
      if (loc == null || !mounted) return;
      setState(() => _leaving = true);
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) context.router.maybePop(true);
      });
    } catch (e) {
      AppLogger.instance.info('send step fix save failed: $e');
      if (mounted) showFieldToast(context, title: context.ui(ReportText.docFailed), tone: FieldTone.error);
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  /// Keeps the invoice when going back without sending.
  Future<void> _back() async {
    if (_leaving) return;
    if (!_loading && !_saving) {
      try {
        await _saveLocal(waitForLocation: false);
      } catch (e) {
        AppLogger.instance.info('send step save on back failed: $e');
      }
    }
    if (!mounted) return;
    setState(() => _leaving = true);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) context.router.maybePop();
    });
  }

  // ---- UI ----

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
    return BlocBuilder<AssetSubmissionBloc, AssetSubmissionState>(
      builder: (context, state) {
        final progress = state.maybeWhen(inProgress: (p) => p, failure: (p) => p, orElse: () => null);
        final busy = _saving || progress?.isActive == true;
        final canSend = !_loading && !busy && _picking == null && (!_invoiceRequired || _invoiceDone);
        return PopScope(
          canPop: _leaving,
          onPopInvokedWithResult: (didPop, _) {
            if (!didPop && !busy) _back();
          },
          child: FieldPageScaffold(
            header: header,
            bottomNav: appBottomNav(context, AppNavTab.installations),
            body: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                FieldPageTitle(
                  context.ui(ReportText.invoiceSend),
                  onBack: busy ? null : _back,
                  backLabel: context.ui(ShellText.back),
                ),
                const SizedBox(height: FieldSpace.s4),
                if (_loading)
                  const Padding(padding: EdgeInsets.all(FieldSpace.s8), child: Center(child: FieldSpinner()))
                else ...[
                  if (widget.rectification) ...[
                    FieldNotice(context.ui(ReportText.rectification), tone: FieldTone.warning),
                    const SizedBox(height: FieldSpace.s4),
                  ],
                  if (widget.fixNotes case final notes? when notes.isNotEmpty) ...[
                    FieldSectionCard(
                      icon: FieldIcons.alert,
                      title: context.ui(ReportText.reviewerNotes),
                      description: context.ui(ReportText.fixNotesHint),
                      child: ReviewerNotes(notes),
                    ),
                    const SizedBox(height: FieldSpace.s4),
                  ],
                  FieldSectionCard(
                    icon: FieldIcons.file,
                    title: context.ui(ReportText.invoice),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        FieldPhotoField(
                          label: context.ui(ReportText.invoiceFile),
                          required: _invoiceRequired,
                          photos: [if (_invoice != null) _item(_invoice!)],
                          max: 1,
                          busy: _picking == 'invoice',
                          onAdd: busy || _picking != null ? null : _addInvoice,
                          onRemove: busy ? null : (_) => setState(() => _invoice = null),
                          onOpen: (_) => _open(_invoice!),
                          addText: context.ui(ReportText.invoiceNoFile),
                          addLabel: context.ui(ReportText.invoiceUpload),
                          removeLabel: context.ui(ReportText.docRemove),
                        ),
                        const SizedBox(height: FieldSpace.s4),
                        FieldInput(
                          label: context.ui(ReportText.invoiceNumber),
                          controller: _number,
                          required: _invoiceRequired,
                          enabled: !busy,
                          placeholder: context.ui(ReportText.invoiceNumberHint),
                          textInputAction: TextInputAction.done,
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: FieldSpace.s4),
                  FieldSectionCard(
                    icon: FieldIcons.fileText,
                    title: '${context.ui(ReportText.otherDocs)} ${context.ui(ReportText.optional)}',
                    description: context.ui(ReportText.otherDocsHint),
                    collapsible: true,
                    initiallyOpen: _others.isNotEmpty,
                    child: FieldPhotoField(
                      label: context.ui(ReportText.docFiles),
                      required: false,
                      photos: [for (final f in _others) _item(f)],
                      busy: _picking == 'others',
                      onAdd: busy || _picking != null ? null : _addOther,
                      onRemove: busy ? null : (i) => setState(() => _others = [..._others]..removeAt(i)),
                      onOpen: (i) => _open(_others[i]),
                      addText: context.ui(ReportText.docAddFile),
                      addLabel: context.ui(ReportText.docAddFile),
                      removeLabel: context.ui(ReportText.docRemove),
                    ),
                  ),
                  const SizedBox(height: FieldSpace.s6),
                  if (widget.fixNotes != null)
                    FieldButton(
                      label: context.ui(ReportText.save),
                      size: FieldButtonSize.md,
                      fullWidth: true,
                      processing: busy,
                      onPressed: !_loading && !busy && _picking == null ? _saveFix : null,
                    )
                  else
                    FieldButton(
                      label: context.ui(busy ? ReportText.sending : ReportText.send),
                      size: FieldButtonSize.md,
                      fullWidth: true,
                      processing: busy,
                      onPressed: canSend ? _send : null,
                    ),
                ],
              ],
            ),
          ),
        );
      },
    );
  }
}
