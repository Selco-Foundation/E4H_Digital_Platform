import 'dart:io';

import 'package:digit_ui_components/services/location_bloc.dart';
import 'package:field_ui/field_ui.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../blocs/scheduled_visit/scheduled_visit.dart';
import '../../model/scheduled_visit/scheduled_visit.dart';
import '../../router/app_router.dart';
import '../../utils/utils.dart';
import '../i18n/amc_text.dart';
import '../i18n/report_text.dart';
import '../i18n/shell_text.dart';
import '../i18n/ui_text.dart';
import '../report/file_viewer_page.dart';
import '../report/report_photo.dart';
import '../shell/app_languages.dart';
import '../shell/bottom_nav.dart';
import '../shell/side_menu.dart';
import 'amc_photo_store.dart';

/// A2: photos of the AMC visit (old AMC media page): any number of photos,
/// with the old selfie instruction. Save keeps them on the phone for the
/// send; it pops `true`.
@RoutePage(name: 'FieldAmcPhotosRoute')
class AmcPhotosPage extends StatefulWidget {
  const AmcPhotosPage({super.key, required this.visit});

  final ScheduledVisit visit;

  @override
  State<AmcPhotosPage> createState() => _AmcPhotosPageState();
}

class _AmcPhotosPageState extends State<AmcPhotosPage> {
  late final AmcPhotoStore _store = AmcPhotoStore(context.read<ScheduledVisitBloc>().isar);
  final List<AmcPhoto> _photos = [];
  final List<File?> _files = [];
  bool _loading = true;
  bool _saving = false;
  int? _busy;

  @override
  void initState() {
    super.initState();
    context.read<LocationBloc>()
      ..add(const LocationEvent.requestPermission())
      ..add(const LocationEvent.requestService());
    _load();
  }

  Future<void> _load() async {
    final photos = await _store.load(widget.visit);
    final files = <File?>[];
    for (final p in photos) {
      try {
        files.add(await getCachedFile(p.path));
      } catch (_) {
        files.add(null);
      }
    }
    if (!mounted) return;
    setState(() {
      _photos
        ..clear()
        ..addAll(photos);
      _files
        ..clear()
        ..addAll(files);
      _loading = false;
    });
  }

  String get _title => context.ui(AmcText.photosTitle);

  Future<void> _add(int tile) async {
    setState(() => _busy = tile);
    try {
      final paths = await pickReportPhotos(context, title: _title, multiple: true);
      if (!mounted || paths.isEmpty) return;
      setState(() {
        for (final p in paths) {
          _photos.add(AmcPhoto(p));
          _files.add(File(p));
        }
      });
    } finally {
      if (mounted) setState(() => _busy = null);
    }
  }

  Future<void> _replace(int i) async {
    setState(() => _busy = i);
    try {
      final paths = await pickReportPhotos(context, title: _title);
      if (!mounted || paths.isEmpty) return;
      setState(() {
        _photos[i] = AmcPhoto(paths.first);
        _files[i] = File(paths.first);
      });
    } finally {
      if (mounted) setState(() => _busy = null);
    }
  }

  void _remove(int i) => setState(() {
    _photos.removeAt(i);
    _files.removeAt(i);
  });

  void _open(int i) =>
      openReportFile(context, path: _files[i]?.path ?? _photos[i].path, name: '$_title ${i + 1}', pdf: false);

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

  Future<void> _save() async {
    if (_saving) return;
    setState(() => _saving = true);
    try {
      final loc = await _location();
      if (loc == null || !mounted) return;
      await _store.save(
        visitId: widget.visit.id ?? '',
        photos: _photos,
        files: _files,
        latitude: loc.$1,
        longitude: loc.$2,
      );
      if (mounted) await context.router.maybePop(true);
    } catch (_) {
      if (mounted) showFieldToast(context, title: context.ui(ReportText.saveFailed), tone: FieldTone.error);
    } finally {
      if (mounted) setState(() => _saving = false);
    }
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
    return FieldPageScaffold(
      header: header,
      bottomNav: appBottomNav(context, AppNavTab.amc),
      body: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          FieldPageTitle(_title, onBack: () => context.router.maybePop(), backLabel: context.ui(ShellText.back)),
          const SizedBox(height: FieldSpace.s4),
          if (_loading)
            const Padding(padding: EdgeInsets.all(FieldSpace.s8), child: Center(child: FieldSpinner()))
          else ...[
            FieldNotice(context.ui(AmcText.selfieHint), tone: FieldTone.info),
            const SizedBox(height: FieldSpace.s4),
            FieldSectionCard(
              icon: FieldIcons.camera,
              title: _title,
              trailing: _photos.isEmpty
                  ? null
                  : FieldChip(context.uiArgs(AmcText.photoCount, {'n': _photos.length}), tone: FieldChipTone.count),
              child: FieldPhotoTiles(
                photos: [for (final f in _files) f == null ? null : FileImage(f)],
                slots: 1,
                busyTile: _busy,
                onAdd: _saving ? null : _add,
                onReplace: _saving ? null : _replace,
                onRemove: _saving ? null : _remove,
                onOpen: _open,
                addLabel: context.ui(ReportText.addPhoto),
                removeLabel: context.ui(ReportText.removePhoto),
                replaceLabel: context.ui(ReportText.replacePhoto),
                photoLabel: context.ui(ReportText.photoN),
              ),
            ),
            const SizedBox(height: FieldSpace.s6),
            FieldButton(
              label: context.ui(ReportText.save),
              size: FieldButtonSize.md,
              fullWidth: true,
              processing: _saving,
              onPressed: _saving || _busy != null ? null : _save,
            ),
          ],
        ],
      ),
    );
  }
}
