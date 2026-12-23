import 'dart:io';

import 'package:digit_ui_components/services/location_bloc.dart';
import 'package:field_ui/field_ui.dart';
import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../model/activity_facility_workflow/activity_facility_workflow.dart';
import '../../utils/app_logger.dart';
import '../../utils/document_upload_validation.dart';
import '../../utils/utils.dart';
import '../i18n/report_text.dart';
import '../i18n/ui_text.dart';
import 'document_store.dart';
import 'file_viewer_page.dart';
import 'report_photo.dart';
import 'send_store.dart';

/// Take photo / Upload from phone / Upload PDF; returns up to [max] files
/// (null: no limit, one camera photo per tap). Files over the upload size are
/// dropped with a toast.
Future<List<StoredDocument>> pickReportFiles(
  BuildContext context,
  String title,
  int? max,
) async {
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
  if (source == null || !context.mounted) return const [];
  final List<StoredDocument> picked;
  if (source == FieldPhotoSource.file) {
    final result = await FilePicker.platform.pickFiles(
      type: FileType.custom,
      allowedExtensions: const ['pdf'],
      allowMultiple: max == null || max > 1,
    );
    picked = [];
    for (final f in result?.files ?? const <PlatformFile>[]) {
      final path = f.path;
      if (path == null || path.isEmpty) continue;
      if (extensionOfFileName(f.name) != 'pdf' &&
          extensionOfFileName(path) != 'pdf')
        continue;
      picked.add(
        StoredDocument(
          path: await copyFileToLocalDir(File(path)),
          name: f.name,
          pdf: true,
        ),
      );
    }
  } else {
    if (!context.mounted) return const [];
    final paths = await takeReportPhotos(
      context,
      source,
      multiple: max == null,
      max: max,
    );
    picked = [
      for (final p in paths)
        StoredDocument(path: p, name: p.split('/').last, pdf: false),
    ];
  }
  final ok = <StoredDocument>[];
  var tooBig = false;
  for (final f in max == null ? picked : picked.take(max)) {
    if (await File(f.path).length() > documentUploadMaxFileSizeBytes) {
      tooBig = true;
      continue;
    }
    ok.add(f);
  }
  if (tooBig && context.mounted) {
    showFieldToast(
      context,
      title: context.ui(ReportText.docMaxSize),
      tone: FieldTone.error,
    );
  }
  return ok;
}

/// The hub's optional "Other documents" card (old summary's "Installation
/// Completion Report" upload), above Submit Report. Every add or remove is
/// saved on the phone at once, so there is no Save button.
class OtherDocsCard extends StatefulWidget {
  const OtherDocsCard({
    super.key,
    required this.activityFacilityId,
    required this.workflow,
    required this.store,
    this.needsFix = false,
    this.onSaved,
    this.enabled = true,
  });

  final String activityFacilityId;
  final ActivityFacilityWorkflow workflow;
  final SendStore store;

  /// Rejected report: these files are part of the reviewer's "Installation
  /// Completion Report" section and were not saved again yet (red, with a
  /// Needs fix chip). The reviewer's note shows below the card, on the hub.
  final bool needsFix;

  /// After each saved change (the hub marks the fix done and reloads).
  final VoidCallback? onSaved;
  final bool enabled;

  @override
  State<OtherDocsCard> createState() => _OtherDocsCardState();
}

class _OtherDocsCardState extends State<OtherDocsCard> {
  List<StoredDocument> _files = const [];
  final Map<String, File?> _local = {};
  bool _loading = true;
  bool _busy = false;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    var files = const <StoredDocument>[];
    try {
      files = await widget.store.loadOtherFiles(
        widget.activityFacilityId,
        widget.workflow,
      );
    } catch (e) {
      AppLogger.instance.info('other docs load failed: $e');
    }
    for (final f in files) {
      if (!f.pdf) _local[f.path] = await _fileOf(f.path);
    }
    if (!mounted) return;
    setState(() {
      _files = files;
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

  Future<void> _save(List<StoredDocument> files) async {
    final st = context.read<LocationBloc>().state;
    await widget.store.saveOtherFiles(
      activityFacilityId: widget.activityFacilityId,
      files: files,
      latitude: st.latitude?.toString() ?? '',
      longitude: st.longitude?.toString() ?? '',
    );
    if (!mounted) return;
    setState(() => _files = files);
    widget.onSaved?.call();
  }

  Future<void> _add() async {
    setState(() => _busy = true);
    try {
      // No limit on other documents.
      final picked = await pickReportFiles(
        context,
        context.ui(ReportText.otherDocs),
        null,
      );
      if (!mounted || picked.isEmpty) return;
      for (final f in picked) {
        if (!f.pdf) _local[f.path] = File(f.path);
      }
      await _save([..._files, ...picked]);
    } catch (e) {
      AppLogger.instance.info('other docs add failed: $e');
      if (mounted)
        showFieldToast(
          context,
          title: context.ui(ReportText.docFailed),
          tone: FieldTone.error,
        );
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _remove(int i) async {
    setState(() => _busy = true);
    try {
      await _save([..._files]..removeAt(i));
    } catch (e) {
      AppLogger.instance.info('other docs remove failed: $e');
      if (mounted)
        showFieldToast(
          context,
          title: context.ui(ReportText.docFailed),
          tone: FieldTone.error,
        );
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  void _open(StoredDocument f) => openReportFile(
    context,
    path: _local[f.path]?.path ?? f.path,
    name: f.name,
    pdf: f.pdf,
  );

  FieldPhotoItem _item(StoredDocument f) =>
      f.pdf || _local[f.path] == null
          ? FieldPhotoItem.file(
            name: f.name,
            icon: f.pdf ? FieldIcons.fileText : FieldIcons.camera,
          )
          : FieldPhotoItem(image: FileImage(_local[f.path]!), name: f.name);

  @override
  Widget build(BuildContext context) {
    final canEdit = widget.enabled && !_loading && !_busy;
    return FieldSectionCard(
      error: widget.needsFix,
      trailing: widget.needsFix ? FieldChip(context.ui(ReportText.needsFix), tone: FieldChipTone.failed) : null,
      icon: FieldIcons.fileText,
      title:
          '${context.ui(ReportText.otherDocs)} ${context.ui(ReportText.optional)}',
      description: context.ui(ReportText.otherDocsHint),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          FieldPhotoField(
            label: context.ui(ReportText.docFiles),
            required: false,
            photos: [for (final f in _files) _item(f)],
            busy: _loading || _busy,
            onAdd: canEdit ? _add : null,
            onRemove: canEdit ? _remove : null,
            onOpen: (i) => _open(_files[i]),
            addText: context.ui(ReportText.docAddFile),
            addLabel: context.ui(ReportText.docAddFile),
            removeLabel: context.ui(ReportText.docRemove),
          ),
        ],
      ),
    );
  }
}
