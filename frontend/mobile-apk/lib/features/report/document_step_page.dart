import 'dart:io';

import 'package:digit_ui_components/services/location_bloc.dart';
import 'package:field_ui/field_ui.dart';
import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../blocs/activity_facility/activity_facility.dart';
import '../../router/app_router.dart';
import '../../utils/app_logger.dart';
import '../../utils/document_upload_validation.dart';
import '../../utils/utils.dart';
import '../i18n/report_text.dart';
import '../i18n/shell_text.dart';
import '../i18n/ui_text.dart';
import '../shell/app_languages.dart';
import '../shell/bottom_nav.dart';
import '../shell/side_menu.dart';
import 'document_store.dart';
import 'rejection.dart';
import 'reviewer_notes.dart';
import 'file_viewer_page.dart';
import 'report_photo.dart';

/// Document step (I3; not in the design, kept by decision): warranty card,
/// asset handover document or installation completion certificate. Up to 3
/// photos or PDFs, 5 MB each, at least one needed (old rules). Replaces the
/// three old document pages; saves to the same tables.
@RoutePage(name: 'FieldDocumentStepRoute')
class DocumentStepPage extends StatefulWidget {
  const DocumentStepPage({
    super.key,
    required this.kind,
    required this.activityFacilityId,
    required this.userType,
    this.store,
    this.after,
    this.fixNotes,
  });

  /// Rejected report: the reviewer's notes for this document's section.
  final List<ReviewerNote>? fixNotes;

  /// Opened after the last document of the chain (Installation Images).
  final PageRouteInfo? after;

  final ReportDocument kind;
  final String activityFacilityId;
  final String userType;
  final DocumentStore? store;

  @override
  State<DocumentStepPage> createState() => _DocumentStepPageState();
}

class _DocumentStepPageState extends State<DocumentStepPage> {
  late final DocumentStore _store =
      widget.store ?? DocumentStore(context.read<ActivityFacilityBloc>().isar);

  List<StoredDocument> _files = const [];

  /// Saved before this visit: Save then returns to the hub (final prototype).
  bool _wasDone = false;

  /// Local file of each shown item (null while a filestore file is missing).
  final Map<String, File?> _local = {};
  bool _loading = true;
  bool _saving = false;
  bool _picking = false;

  /// Old summary order: Completion Certificate, Handover, Warranty Card.
  ReportDocument? get _next => switch (widget.kind) {
    ReportDocument.certificate => ReportDocument.handover,
    ReportDocument.handover => ReportDocument.warrantyCard,
    ReportDocument.warrantyCard => null,
  };

  /// The old document pages' title, prompt and instruction lines.
  UiText get _title => switch (widget.kind) {
    ReportDocument.warrantyCard => ReportText.warrantyTitle,
    ReportDocument.handover => ReportText.handoverTitle,
    ReportDocument.certificate => ReportText.certificateTitle,
  };

  UiText get _prompt => switch (widget.kind) {
    ReportDocument.warrantyCard => ReportText.warrantyPrompt,
    ReportDocument.handover => ReportText.handoverPrompt,
    ReportDocument.certificate => ReportText.certificatePrompt,
  };

  List<UiText> get _lines => switch (widget.kind) {
    ReportDocument.warrantyCard => const [
      ReportText.warrantyInstructions,
      ReportText.docHint,
      ReportText.docMaxSize,
      ReportText.docMaxFiles,
    ],
    ReportDocument.handover => const [
      ReportText.iccHandoverInstructions,
      ReportText.handoverFormats,
      ReportText.handoverMaxSize,
      ReportText.handoverMaxFiles,
    ],
    ReportDocument.certificate => const [
      ReportText.iccHandoverInstructions,
      ReportText.certificateFormats,
      ReportText.certificateMaxSize,
      ReportText.certificateMaxFiles,
    ],
  };

  @override
  void initState() {
    super.initState();
    context.read<LocationBloc>()
      ..add(const LocationEvent.requestPermission())
      ..add(const LocationEvent.requestService());
    _load();
  }

  Future<void> _load() async {
    var files = const <StoredDocument>[];
    try {
      files = await _store.load(widget.kind, widget.activityFacilityId);
    } catch (e) {
      AppLogger.instance.info('document step load failed: $e');
    }
    for (final f in files) {
      if (!f.pdf) _local[f.path] = await _fileOf(f.path);
    }
    if (!mounted) return;
    setState(() {
      _files = files;
      _wasDone = files.isNotEmpty;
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

  // ---- Actions ----

  Future<void> _add() async {
    final left = kReportDocumentMaxFiles - _files.length;
    if (left <= 0) return;
    final title = context.ui(_title);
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
    if (source == null || !mounted) return;
    setState(() => _picking = true);
    try {
      final List<StoredDocument> added;
      if (source == FieldPhotoSource.file) {
        added = await _pickPdfs(left);
      } else {
        final paths = await takeReportPhotos(context, source, max: left);
        added = [
          for (final path in paths)
            StoredDocument(path: path, name: _basename(path), pdf: false),
        ];
      }
      final ok = <StoredDocument>[];
      var tooBig = false;
      for (final f in added.take(left)) {
        if (await File(f.path).length() > documentUploadMaxFileSizeBytes) {
          tooBig = true;
          continue;
        }
        if (!f.pdf) _local[f.path] = File(f.path);
        ok.add(f);
      }
      if (!mounted) return;
      if (tooBig)
        showFieldToast(
          context,
          title: context.ui(ReportText.docMaxSize),
          tone: FieldTone.error,
        );
      if (added.length > left)
        showFieldToast(
          context,
          title: context.ui(ReportText.docMaxFiles),
          tone: FieldTone.warning,
        );
      if (ok.isNotEmpty) setState(() => _files = [..._files, ...ok]);
    } catch (e) {
      AppLogger.instance.info('document pick failed: $e');
      if (mounted)
        showFieldToast(
          context,
          title: context.ui(ReportText.docFailed),
          tone: FieldTone.error,
        );
    } finally {
      if (mounted) setState(() => _picking = false);
    }
  }

  Future<List<StoredDocument>> _pickPdfs(int left) async {
    final result = await FilePicker.platform.pickFiles(
      type: FileType.custom,
      allowedExtensions: const ['pdf'],
      allowMultiple: left > 1,
    );
    final out = <StoredDocument>[];
    for (final f in result?.files ?? const <PlatformFile>[]) {
      final path = f.path;
      if (path == null || path.isEmpty) continue;
      if (extensionOfFileName(f.name) != 'pdf' &&
          extensionOfFileName(path) != 'pdf') {
        if (mounted)
          showFieldToast(
            context,
            title: context.ui(ReportText.docOnlyPdf),
            tone: FieldTone.error,
          );
        continue;
      }
      out.add(
        StoredDocument(
          path: await copyFileToLocalDir(File(path)),
          name: f.name,
          pdf: true,
        ),
      );
    }
    return out;
  }

  void _remove(int i) => setState(() => _files = [..._files]..removeAt(i));

  void _open(int i) {
    final f = _files[i];
    openReportFile(
      context,
      path: _local[f.path]?.path ?? f.path,
      name: f.name,
      pdf: f.pdf,
    );
  }

  Future<(String, String)?> _location() async {
    final loc = context.read<LocationBloc>();
    var s = loc.state;
    if (s.latitude == null || s.longitude == null) {
      try {
        s = await loc.stream
            .firstWhere((x) => x.latitude != null && x.longitude != null)
            .timeout(const Duration(seconds: 10));
      } catch (_) {
        if (mounted)
          showFieldToast(
            context,
            title: context.ui(ReportText.noLocation),
            tone: FieldTone.error,
          );
        return null;
      }
    }
    return (s.latitude.toString(), s.longitude.toString());
  }

  Future<void> _save() async {
    if (_saving) return;
    setState(() => _saving = true);
    try {
      final loc = await _location();
      if (loc == null || !mounted) return;
      await _store.save(
        kind: widget.kind,
        activityFacilityId: widget.activityFacilityId,
        userType: widget.userType,
        files: _files,
        latitude: loc.$1,
        longitude: loc.$2,
      );
      if (!mounted) return;
      final next = _next;
      final after = widget.after;
      if (_wasDone) {
        showFieldToast(context, title: context.uiArgs(ReportText.pageSaved, {'page': context.ui(_title)}), tone: FieldTone.success);
        await context.router.maybePop(true);
      } else if (next == null && after != null) {
        await context.router.replace(after);
      } else if (next == null) {
        await context.router.maybePop();
      } else {
        await context.router.replace(
          FieldDocumentStepRoute(
            key: ValueKey(next),
            kind: next,
            activityFacilityId: widget.activityFacilityId,
            userType: widget.userType,
            after: after,
          ),
        );
      }
    } catch (e) {
      AppLogger.instance.info('document step save failed: $e');
      if (mounted)
        showFieldToast(
          context,
          title: context.ui(ReportText.docFailed),
          tone: FieldTone.error,
        );
    } finally {
      if (mounted) setState(() => _saving = false);
    }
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
    final title = context.ui(_title);
    return FieldPageScaffold(
      header: header,
      bottomNav: appBottomNav(context, AppNavTab.installations),
      body: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          FieldPageTitle(
            title,
            onBack: () => context.router.maybePop(),
            backLabel: context.ui(ShellText.back),
          ),
          const SizedBox(height: FieldSpace.s4),
          if (_loading)
            const Padding(
              padding: EdgeInsets.all(FieldSpace.s8),
              child: Center(child: FieldSpinner()),
            )
          else ...[
            // Upload instructions sit above the card; the card holds only the prompt.
            Text(context.ui(_lines.first), style: FieldText.body10),
            const SizedBox(height: FieldSpace.s1),
            for (final l in _lines.skip(1))
              Text(
                context.ui(l),
                style: FieldText.body9.copyWith(
                  color: FieldColors.textSecondary,
                ),
              ),
            const SizedBox(height: FieldSpace.s4),
            if (widget.fixNotes case final notes? when notes.isNotEmpty) ...[
              ReviewerNotes(notes),
              const SizedBox(height: FieldSpace.s4),
            ],
            FieldSectionCard(
              icon: FieldIcons.fileText,
              // The server's prompt is often just the step name again; then
              // the card is titled by what it holds instead.
              title: _sameTitle(context.ui(_prompt), title) ? context.ui(ReportText.uploadDoc) : context.ui(_prompt),
              child: FieldPhotoField(
                label: context.ui(ReportText.docFiles),
                photos: [
                  for (final f in _files)
                    f.pdf || _local[f.path] == null
                        ? FieldPhotoItem.file(
                          name: f.name,
                          icon: f.pdf ? FieldIcons.fileText : FieldIcons.camera,
                        )
                        : FieldPhotoItem(
                          image: FileImage(_local[f.path]!),
                          // Camera files are named by timestamp; show "Photo n".
                          name: context.uiArgs(ReportText.photoN, {'n': _files.indexOf(f) + 1}),
                        ),
                ],
                max: kReportDocumentMaxFiles,
                busy: _picking,
                onAdd:
                    _saving || _files.length >= kReportDocumentMaxFiles
                        ? null
                        : _add,
                onRemove: _saving || _picking ? null : _remove,
                onOpen: _open,
                openLabel: null,
                addText: context.ui(ReportText.docAddFile),
                addLabel: context.ui(ReportText.docAddFile),
                removeLabel: context.ui(ReportText.docRemove),
              ),
            ),
            const SizedBox(height: FieldSpace.s6),
            FieldButton(
              label: context.ui(
                _wasDone || (_next == null && widget.after == null)
                    ? ReportText.save
                    : ReportText.saveNext,
              ),
              size: FieldButtonSize.md,
              fullWidth: true,
              processing: _saving,
              onPressed:
                  _files.isNotEmpty && !_saving && !_picking ? _save : null,
            ),
          ],
        ],
      ),
    );
  }
}

String _basename(String path) {
  final norm = path.replaceAll('\\', '/');
  final i = norm.lastIndexOf('/');
  return i == -1 ? norm : norm.substring(i + 1);
}

/// "Please Upload Warranty Card" vs "Warranty Card": the same words apart
/// from a leading "Please upload".
bool _sameTitle(String prompt, String title) {
  String norm(String t) =>
      t.toLowerCase().replaceFirst(RegExp(r'^\s*please\s+upload\s+(the\s+)?'), '').replaceAll(RegExp(r'\s+'), ' ').trim();
  return norm(prompt) == norm(title);
}
