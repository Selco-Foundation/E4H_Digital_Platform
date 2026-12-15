import 'dart:io';

import 'package:field_ui/field_ui.dart';
import 'package:flutter/material.dart';
import 'package:flutter_pdfview/flutter_pdfview.dart';

import '../../utils/utils.dart';
import '../i18n/report_text.dart';
import '../i18n/ui_text.dart';

/// Opens a saved photo or PDF full screen. [path] is a local path or a
/// filestore id (downloaded once and kept, as the old viewers did).
Future<void> openReportFile(BuildContext context, {required String path, required String name, required bool pdf}) {
  return Navigator.of(context).push<void>(
    MaterialPageRoute<void>(
      fullscreenDialog: true,
      builder: (_) => FileViewerPage(path: path, name: name, pdf: pdf),
    ),
  );
}

class FileViewerPage extends StatefulWidget {
  const FileViewerPage({super.key, required this.path, required this.name, required this.pdf});

  final String path;
  final String name;
  final bool pdf;

  @override
  State<FileViewerPage> createState() => _FileViewerPageState();
}

class _FileViewerPageState extends State<FileViewerPage> {
  File? _file;
  bool _loading = true;
  bool _failed = false;
  int _pages = 0;
  int _page = 0;

  @override
  void initState() {
    super.initState();
    _resolve();
  }

  Future<void> _resolve() async {
    File? file;
    try {
      file = await getCachedFile(widget.path);
      if (file != null && !await file.exists()) file = null;
    } catch (_) {
      file = null;
    }
    if (!mounted) return;
    setState(() {
      _file = file;
      _failed = file == null;
      _loading = false;
    });
  }

  @override
  Widget build(BuildContext context) {
    final file = _file;
    Widget? child;
    if (file != null && !_failed) {
      child = widget.pdf
          ? PDFView(
              filePath: file.path,
              enableSwipe: true,
              autoSpacing: true,
              pageFling: true,
              fitPolicy: FitPolicy.WIDTH,
              onRender: (pages) => setState(() => _pages = pages ?? 0),
              onPageChanged: (page, total) => setState(() {
                _page = page ?? 0;
                _pages = total ?? _pages;
              }),
              onError: (_) => setState(() => _failed = true),
            )
          : InteractiveViewer(
              maxScale: 5,
              child: Center(
                child: Image.file(
                  file,
                  fit: BoxFit.contain,
                  errorBuilder: (_, __, ___) => const FieldIcon(FieldIcons.camera, color: FieldColors.iconDisabled),
                ),
              ),
            );
    }
    return Scaffold(
      body: FieldViewerScreen(
        title: widget.name,
        closeLabel: context.ui(ReportText.viewerClose),
        onClose: () => Navigator.of(context).maybePop(),
        caption: widget.pdf && _pages > 0 ? context.uiArgs(ReportText.viewerPage, {'n': _page + 1, 'total': _pages}) : null,
        loading: _loading,
        message: _failed ? context.ui(ReportText.viewerFailed) : null,
        child: child,
      ),
    );
  }
}
