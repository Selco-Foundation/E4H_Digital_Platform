import 'dart:io';

import 'package:digit_ui_components/services/location_bloc.dart';
import 'package:field_ui/field_ui.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../blocs/activity_facility/activity_facility.dart';
import '../../router/app_router.dart';
import '../../utils/app_logger.dart';
import '../../utils/utils.dart';
import '../i18n/report_text.dart';
import '../i18n/shell_text.dart';
import '../i18n/ui_text.dart';
import '../shell/app_languages.dart';
import '../shell/bottom_nav.dart';
import '../shell/side_menu.dart';
import 'file_viewer_page.dart';
import 'photo_store.dart';
import 'report_photo.dart';
import 'rejection.dart';
import 'reviewer_notes.dart';

/// A photo on screen: what is stored, and the file to show.
class _Photo {
  const _Photo(this.stored, this.file);

  final StoredPhoto stored;
  final File? file;
}

/// Design Photos step (I3): one card per MDMS photo group with photo tiles and
/// + tiles for the photos still needed. Replaces the old installation images
/// page; saves to the same table.
@RoutePage(name: 'FieldPhotoStepRoute')
class PhotoStepPage extends StatefulWidget {
  const PhotoStepPage({
    super.key,
    required this.activityFacilityId,
    required this.userType,
    required this.systemType,
    this.rectification = false,
    this.rejection,
    this.store,
  });

  final String activityFacilityId;
  final String userType;
  final String systemType;

  /// Rectification sites may send fewer photos than needed (old rule).
  final bool rectification;

  /// Rejected report (I6): the reviewer's photo notes. Flagged groups get a
  /// red outline and open first; Save returns to the hub with `true`.
  final ReportRejection? rejection;
  final PhotoStore? store;

  @override
  State<PhotoStepPage> createState() => _PhotoStepPageState();
}

class _PhotoStepPageState extends State<PhotoStepPage> {
  late final PhotoStore _store = widget.store ?? PhotoStore(context.read<ActivityFacilityBloc>().isar);

  List<PhotoGroup> _groups = const [];
  final Map<String, List<_Photo>> _photos = {};
  bool _loading = true;
  bool _saving = false;

  /// (group code, tile index) of the tile preparing a photo.
  (String, int)? _busy;

  @override
  void initState() {
    super.initState();
    context.read<LocationBloc>()
      ..add(const LocationEvent.requestPermission())
      ..add(const LocationEvent.requestService());
    _load();
  }

  Future<void> _load() async {
    List<PhotoGroup> groups = const [];
    Map<String, List<StoredPhoto>> saved = const {};
    try {
      groups = await _store.groups(widget.systemType);
      saved = await _store.load(widget.activityFacilityId);
    } catch (e) {
      AppLogger.instance.info('photo step load failed: $e');
    }
    final photos = <String, List<_Photo>>{};
    for (final MapEntry(key: code, value: list) in saved.entries) {
      photos[code] = [for (final p in list) _Photo(p, await _fileOf(p.path))];
    }
    if (!mounted) return;
    setState(() {
      _groups = groups;
      _photos
        ..clear()
        ..addAll(photos);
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

  List<_Photo> _of(PhotoGroup g) => _photos[g.code] ?? const [];

  int _have(PhotoGroup g) => _of(g).length.clamp(0, g.need);

  int get _total => _groups.fold(0, (a, g) => a + g.need);

  int get _done => _groups.fold(0, (a, g) => a + _have(g));

  bool get _complete => _groups.isNotEmpty && (widget.rectification || _done == _total);

  // ---- Actions ----

  Future<void> _add(PhotoGroup g, int tile) async {
    final left = g.need - _of(g).length;
    if (left <= 0) return;
    setState(() => _busy = (g.code, tile));
    try {
      // Camera: the photos this group still needs (required = allowed here).
      final paths = await pickReportPhotos(context, title: g.title, max: left, shots: left);
      final added = <_Photo>[
        for (final path in paths.take(left)) _Photo(StoredPhoto(path: path), File(path)),
      ];
      if (mounted && added.isNotEmpty) setState(() => _photos[g.code] = [..._of(g), ...added]);
    } finally {
      if (mounted) setState(() => _busy = null);
    }
  }

  Future<void> _replace(PhotoGroup g, int i) async {
    setState(() => _busy = (g.code, i));
    try {
      final paths = await pickReportPhotos(context, title: g.title);
      if (!mounted || paths.isEmpty) return;
      final list = [..._of(g)];
      list[i] = _Photo(StoredPhoto(path: paths.first), File(paths.first));
      setState(() => _photos[g.code] = list);
    } finally {
      if (mounted) setState(() => _busy = null);
    }
  }

  void _remove(PhotoGroup g, int i) {
    final list = [..._of(g)]..removeAt(i);
    setState(() => _photos[g.code] = list);
  }

  void _open(PhotoGroup g, int i) {
    final p = _of(g)[i];
    openReportFile(
      context,
      path: p.file?.path ?? p.stored.path,
      name: '${g.title} ${i + 1}',
      pdf: false,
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
        activityFacilityId: widget.activityFacilityId,
        userType: widget.userType,
        groups: _groups,
        photos: {
          for (final g in _groups)
            if (_of(g).isNotEmpty) g.code: [for (final p in _of(g)) p.stored],
        },
        latitude: loc.$1,
        longitude: loc.$2,
      );
      if (!mounted) return;
      // Installation Images is the last step before Invoice and Send.
      await context.router.maybePop(widget.rejection != null ? true : null);
    } catch (e) {
      AppLogger.instance.info('photo step save failed: $e');
      if (mounted) showFieldToast(context, title: context.ui(ReportText.photoFailed), tone: FieldTone.error);
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  // ---- UI ----

  /// Photo notes whose group is not in this system's list.
  List<ReviewerNote> get _unmatchedNotes {
    final codes = {for (final g in _groups) g.code.trim().toUpperCase()};
    return [
      for (final n in widget.rejection?.of(FixStep.photos) ?? const <ReviewerNote>[])
        if (!codes.contains(n.photoCode)) n,
    ];
  }

  Widget _group(PhotoGroup g, bool open) {
    final have = _of(g);
    final left = g.need - have.length;
    final notes = widget.rejection?.photo(g.code) ?? const <ReviewerNote>[];
    final tiles = FieldPhotoTiles(
      photos: [for (final p in have) p.file == null ? null : FileImage(p.file!)],
      slots: left.clamp(0, g.need),
      busyTile: _busy?.$1 == g.code ? _busy!.$2 : (_busy != null ? -1 : null),
      flagged: notes.isNotEmpty,
      onAdd: _saving ? null : (tile) => _add(g, tile),
      onReplace: _saving ? null : (i) => _replace(g, i),
      onRemove: _saving ? null : (i) => _remove(g, i),
      onOpen: (i) => _open(g, i),
      addLabel: context.ui(ReportText.addPhoto),
      removeLabel: context.ui(ReportText.removePhoto),
      replaceLabel: context.ui(ReportText.replacePhoto),
      photoLabel: context.ui(ReportText.photoN),
    );
    return FieldSectionCard(
      icon: null,
      divider: false,
      title: g.title,
      collapsible: true,
      initiallyOpen: open,
      trailing: notes.isNotEmpty
          ? FieldChip(context.ui(ReportText.needsFix), tone: FieldChipTone.failed)
          : left > 0 && widget.rectification
          // Final prototype: photos are optional on rectification sites.
          ? FieldChip(context.ui(ReportText.optionalChip), tone: FieldChipTone.neutral)
          : left > 0
          ? FieldChip(context.uiArgs(ReportText.needsN, {'n': left}), tone: FieldChipTone.warning)
          : FieldChip(context.ui(ReportText.done), tone: FieldChipTone.success),
      child: notes.isEmpty
          ? tiles
          : Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [ReviewerNotes(notes), const SizedBox(height: FieldSpace.s3), tiles],
          ),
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
    final flaggedAt = _groups.indexWhere((g) => widget.rejection?.photo(g.code).isNotEmpty ?? false);
    final firstOpen = flaggedAt >= 0 ? flaggedAt : _groups.indexWhere((g) => _of(g).length < g.need);
    return FieldPageScaffold(
      header: header,
      bottomNav: appBottomNav(context, AppNavTab.installations),
      body: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          FieldPageTitle(
            context.ui(ReportText.photosTitle),
            onBack: () => context.router.maybePop(),
            backLabel: context.ui(ShellText.back),
          ),
          const SizedBox(height: FieldSpace.s4),
          if (_loading)
            const Padding(padding: EdgeInsets.all(FieldSpace.s8), child: Center(child: FieldSpinner()))
          else if (_groups.isEmpty)
            FieldNotice(context.ui(ReportText.photosMissing), tone: FieldTone.warning)
          else ...[
            FieldProgressBar(
              value: _total == 0 ? 0 : _done / _total,
              caption: context.uiArgs(ReportText.photosOf, {'done': _done, 'total': _total}),
            ),
            if (widget.rectification) ...[
              const SizedBox(height: FieldSpace.s3),
              FieldNotice(context.ui(ReportText.photosRectification), tone: FieldTone.info),
            ],
            if (_unmatchedNotes case final notes when notes.isNotEmpty) ...[
              const SizedBox(height: FieldSpace.s3),
              ReviewerNotes(notes),
            ],
            const SizedBox(height: FieldSpace.s4),
            for (final (i, g) in _groups.indexed) ...[
              if (i > 0) const SizedBox(height: FieldSpace.s4),
              _group(g, i == (firstOpen < 0 ? 0 : firstOpen)),
            ],
            const SizedBox(height: FieldSpace.s6),
            FieldButton(
              label: context.ui(ReportText.save),
              size: FieldButtonSize.md,
              fullWidth: true,
              processing: _saving,
              onPressed: _complete && !_saving && _busy == null ? _save : null,
            ),
          ],
        ],
      ),
    );
  }
}
