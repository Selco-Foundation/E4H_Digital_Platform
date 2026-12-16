import 'dart:io';

import 'package:collection/collection.dart';
import 'package:digit_ui_components/services/location_bloc.dart';
import 'package:field_ui/field_ui.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:intl/intl.dart';

import '../../blocs/activity_facility/activity_facility.dart';
import '../../blocs/app_init/app_init.dart';
import '../../blocs/asset_type/asset_type.dart';
import '../../blocs/selected_activity_facility/selected_activity_facility.dart';
import '../../blocs/user_type/user_type.dart';
import '../../model/activity_facility_workflow/activity_facility_workflow.dart';
import '../../model/asset_type/asset_type.dart';
import '../../model/brand/brand.dart';
import '../../model/warranty/warranty.dart';
import '../../router/app_router.dart';
import '../../utils/utils.dart';
import '../i18n/report_text.dart';
import '../i18n/shell_text.dart';
import '../i18n/ui_text.dart';
import '../shell/app_languages.dart';
import '../shell/bottom_nav.dart';
import '../shell/side_menu.dart';
import 'report_photo.dart';
import 'scan_serial_page.dart';
import 'rejection.dart';
import 'reviewer_notes.dart';
import 'unit_store.dart';

String _fileName(String path) => path.split(Platform.pathSeparator).last;

/// The order the unit pages follow with "Save and next".
const unitStepOrder = ['BATTERY', 'INVERTER', 'PANEL'];

/// One unit type of the installation report (design "Batteries", "Inverter /
/// PCU", "Solar Panels"). It replaces the old asset type detail, add new
/// asset and media upload pages and saves to the same phone tables.
@RoutePage(name: 'FieldUnitStepRoute')
class UnitStepPage extends StatefulWidget {
  const UnitStepPage({super.key, required this.code, this.fixNotes});

  /// BATTERY, INVERTER or PANEL.
  final String code;

  /// Rejected report (I6): the reviewer's notes for this type. Save then
  /// returns to the hub with `true` instead of opening the next type.
  final List<ReviewerNote>? fixNotes;

  @override
  State<UnitStepPage> createState() => _UnitStepPageState();
}

class _UnitStepPageState extends State<UnitStepPage> {
  ActivityFacilityWorkflow? _wf;
  late final String _userType;
  late final UnitStore _store;

  bool _loading = true;
  bool _saving = false;
  /// Which photo field is picking ('group' or the unit index); only that one
  /// shows the spinner, the others are disabled meanwhile.
  String? _picking;
  bool get _pickingPhoto => _picking != null;

  // MDMS.
  int _min = 1;
  int _max = 99;
  List<Warranty> _warranties = const [];
  List<Brand> _brands = const [];
  List<String> _batteryTypes = const [];
  String _capacityUnit = '';
  String _voltageUnit = '';

  // Form.
  int _count = 1;
  final List<UnitDraft> _units = [];
  final List<TextEditingController> _serials = [];
  final _sharedCapacity = TextEditingController();
  String? _warranty;
  String? _brand;
  String? _brandName;
  String? _batteryType;
  List<GroupPhoto> _photos = [];
  List<GroupPhoto> _videos = [];

  String get _type => UnitStore.typeKey(widget.code);
  bool get _battery => _type == 'battery';
  bool get _inverter => _type == 'inverter';
  bool get _rectification => isRectificationSite(_wf);

  /// Battery and panel capacity is one value for all units; inverter capacity
  /// is per unit (as in the old page).
  bool get _perUnitCapacity => _inverter;

  @override
  void initState() {
    super.initState();
    _userType = context.read<UserTypeBloc>().state.maybeWhen(
      supervisor: () => USER_TYPES.SUPERVISOR.name,
      orElse: () => USER_TYPES.FIELD_STAFF.name,
    );
    _store = UnitStore(context.read<ActivityFacilityBloc>().isar);
    _wf = context.read<SelectedActivityFacilityBloc>().state.whenOrNull(selected: (wf) => wf);
    // The old pages and the old summary read the selected type from this bloc.
    context.read<AssetTypeBloc>().add(AssetTypeEvent.typeSelected(widget.code));
    context.read<LocationBloc>()
      ..add(const LocationEvent.requestPermission())
      ..add(const LocationEvent.requestService());
    _readMdms();
    _load();
  }

  @override
  void dispose() {
    for (final c in _serials) {
      c.dispose();
    }
    _sharedCapacity.dispose();
    super.dispose();
  }

  void _readMdms() {
    final wf = _wf;
    context.read<AppInitialization>().state.maybeWhen(
      initialized: (_, assetCount, assetType, system, warranty, brand, solutionDesign, __) {
        final limit = assetCount.firstOrNull?.data.assetCount.firstWhereOrNull(
          (e) => e.assetTypeCode.toUpperCase() == widget.code,
        );
        _min = (limit?.min ?? 0) > 0 ? limit!.min : 1;
        _max = (limit?.max ?? 0) >= _min ? limit!.max : 99;
        _warranties = (warranty.firstOrNull?.data.warrantyDuration ?? const <Warranty>[])
            .where((w) => w.assetTypeCode.toUpperCase() == widget.code)
            .toList();
        _brands = (brand.firstOrNull?.data.brand ?? const <Brand>[])
            .where((b) => b.active && b.assetTypeCode.toUpperCase() == widget.code)
            .toList();

        // Units of measure and battery types come from the asset type's form
        // fields for this installation's system (same lookup as the old page).
        final details = wf?.activityFacility.facility?.facilityDetails;
        final systemType = details?.systemType?.trim();
        final systemCode = (systemType != null && systemType.isNotEmpty)
            ? systemType
            : solutionDesign
                      .map((m) => m.data)
                      .firstWhereOrNull((sd) => sd.code == details?.solar_solution_design_type)
                      ?.systemCode ??
                  system.firstOrNull?.data.system.firstOrNull?.code;
        final fields = (assetType.firstOrNull?.data.assetType ?? const <AssetType>[])
                .firstWhereOrNull((t) => t.code.toUpperCase() == widget.code)
                ?.formFields ??
            const [];
        String first(String key) =>
            fields.firstWhereOrNull((f) => f.key == key && f.system == systemCode)?.options?.firstOrNull ?? '';
        _capacityUnit = first('capacity_uom');
        _voltageUnit = first('voltage_uom');
        _batteryTypes = fields.firstWhereOrNull((f) => f.types != null)?.types ?? const [];
      },
      orElse: () {},
    );
  }

  /// Capacity and make from the installation's details, as the old pages.
  String get _prefilledCapacity {
    final ad = _wf?.activityFacility.additionalDetails;
    final d = switch (_type) {
      'battery' => ad?.battery,
      'inverter' => ad?.inverter,
      _ => ad?.panel,
    };
    return (d?.capacity ?? '').toString().trim();
  }

  (String?, String?) get _prefilledBrand {
    final ad = _wf?.activityFacility.additionalDetails;
    final d = switch (_type) {
      'battery' => ad?.battery,
      'inverter' => ad?.inverter,
      _ => ad?.panel,
    };
    final code = (d?.brandCode ?? '').trim();
    final name = (d?.brandName ?? '').trim();
    return (code.isEmpty ? null : code, name.isEmpty ? null : name);
  }

  Future<void> _load() async {
    final wf = _wf;
    if (wf == null) return;
    final data = await _store.load(wf.activityFacility.id, widget.code);
    if (!mounted) return;

    final cap = _prefilledCapacity;
    final (brandCode, brandName) = _prefilledBrand;
    // Make: the installation's make wins, except on rectification sites
    // where the user's saved choice wins (old asset type detail rule).
    final saved = data.brand;
    var code = brandCode;
    if ((_rectification && saved != null) || code == null) code = saved;
    final name = (code == brandCode ? brandName : null) ?? _brands.firstWhereOrNull((b) => b.code == code)?.name ?? code;

    setState(() {
      _warranty = _warranties.any((w) => w.duration == data.warranty) ? data.warranty : null;
      _brand = code;
      _brandName = name;
      _batteryType = data.batteryType;
      _photos = [...data.photos];
      _videos = [...data.videos];
      _units
        ..clear()
        ..addAll(data.units);
      for (final u in _units) {
        // Capacity is fixed from the installation unless it's a rectification
        // site and the user already changed it.
        if (cap.isNotEmpty && !(_rectification && u.capacity.trim().isNotEmpty)) u.capacity = cap;
      }
      _count = (data.count > 0 ? data.count : (_units.isNotEmpty ? _units.length : _min)).clamp(_min, _max);
      _sharedCapacity.text = _units.firstOrNull?.capacity.trim().isNotEmpty == true ? _units.first.capacity : cap;
      _syncUnits();
      _loading = false;
    });
  }

  /// Keeps exactly [_count] units and serial fields; extra saved units are
  /// kept in memory (not shown, not saved) in case the count goes back up.
  void _syncUnits() {
    while (_units.length < _count) {
      _units.add(UnitDraft(capacity: _perUnitCapacity ? _prefilledCapacity : _sharedCapacity.text));
    }
    while (_serials.length < _units.length) {
      _serials.add(TextEditingController(text: _units[_serials.length].serial));
    }
  }

  List<UnitDraft> get _visible => _units.take(_count).toList();

  // ---- Completeness (Save is enabled only when everything is filled) ----

  bool get _capacityOk => _perUnitCapacity || _sharedCapacity.text.trim().isNotEmpty;

  /// [filled, total] required items, for the progress bar.
  (int, int) get _progress {
    var filled = 0;
    var total = 0;
    void req(bool ok) {
      total++;
      if (ok) filled++;
    }

    req(_warranty != null);
    req((_brand ?? '').isNotEmpty);
    if (_battery) req(_batteryType != null);
    if (!_perUnitCapacity) req(_capacityOk);
    req(_photos.isNotEmpty);
    for (final u in _visible) {
      req(u.serial.trim().isNotEmpty);
      req(u.hasPhoto);
      if (_perUnitCapacity) req(u.capacity.trim().isNotEmpty);
    }
    return (filled, total);
  }

  bool get _complete {
    final (f, t) = _progress;
    return f == t;
  }

  // ---- Actions ----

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

  Future<void> _addUnitPhoto(int i) async {
    if (_pickingPhoto) return;
    setState(() => _picking = '$i');
    try {
      final paths = await pickReportPhotos(context, title: context.ui(_photoOfText));
      if (paths.isEmpty || !mounted) return;
      final loc = await _location();
      if (loc == null || !mounted) return;
      setState(() {
        _units[i]
          ..photoPath = paths.first
          ..latitude = loc.$1
          ..longitude = loc.$2;
      });
    } finally {
      if (mounted) setState(() => _picking = null);
    }
  }

  Future<void> _addGroupPhotos() async {
    if (_pickingPhoto) return;
    setState(() => _picking = 'group');
    try {
      final paths = await pickReportPhotos(context, title: context.ui(_groupPhotosText), multiple: true);
      if (paths.isEmpty || !mounted) return;
      final loc = await _location();
      if (loc == null || !mounted) return;
      setState(() {
        _photos = [
          ..._photos,
          for (final path in paths) GroupPhoto(path: path, name: _fileName(path), latitude: loc.$1, longitude: loc.$2),
        ];
      });
    } finally {
      if (mounted) setState(() => _picking = null);
    }
  }

  Future<void> _addVideo() async {
    if (_pickingPhoto) return;
    setState(() => _picking = 'video');
    try {
      final path = await pickReportVideo(context, title: context.ui(_videosText));
      if (path == null || !mounted) return;
      final loc = await _location();
      if (loc == null || !mounted) return;
      setState(() {
        _videos = [..._videos, GroupPhoto(path: path, name: _fileName(path), latitude: loc.$1, longitude: loc.$2)];
      });
    } finally {
      if (mounted) setState(() => _picking = null);
    }
  }

  Future<void> _scan(int i) async {
    final code = await scanSerialNumber(context);
    if (!mounted || code == null || code.trim().isEmpty) return;
    setState(() {
      _units[i].serial = code.trim();
      _serials[i].text = code.trim();
    });
  }

  Future<void> _save() async {
    final wf = _wf;
    if (wf == null || !_complete || _saving) return;
    setState(() => _saving = true);
    final units = _visible;
    if (!_perUnitCapacity) {
      for (final u in units) {
        u.capacity = _sharedCapacity.text.trim();
      }
    }
    try {
      await _store.save(
        facilityId: wf.activityFacility.id,
        code: widget.code,
        userType: _userType,
        units: units,
        warranty: _warranty!,
        brand: _brand!,
        batteryType: _battery ? _batteryType : null,
        capacityUnit: _capacityUnit,
        voltageUnit: _voltageUnit,
        photos: _photos,
        videos: _videos,
      );
      if (!mounted) return;
      // Same specification snapshot the old detail page saved.
      saveCacheSpecification(context, activityFacilityId: wf.activityFacility.id, project: wf, selectedAssetType: _type);
      final next = unitStepOrder.indexOf(widget.code) + 1;
      if (widget.fixNotes != null) {
        await context.router.maybePop(true);
      } else if (next < unitStepOrder.length) {
        await context.router.replace(
          FieldUnitStepRoute(key: ValueKey(unitStepOrder[next]), code: unitStepOrder[next]),
        );
      } else {
        await context.router.maybePop();
      }
    } catch (_) {
      if (mounted) showFieldToast(context, title: context.ui(ReportText.saveFailed), tone: FieldTone.error);
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  // ---- Texts per type ----

  UiText get _title => switch (_type) {
    'battery' => ReportText.batteries,
    'inverter' => ReportText.inverters,
    _ => ReportText.panels,
  };
  UiText get _detailsTitle => switch (_type) {
    'battery' => ReportText.batteryDetails,
    'inverter' => ReportText.inverterDetails,
    _ => ReportText.panelDetails,
  };
  UiText get _howMany => switch (_type) {
    'battery' => ReportText.howManyBatteries,
    'inverter' => ReportText.howManyInverters,
    _ => ReportText.howManyPanels,
  };
  UiText get _unitN => switch (_type) {
    'battery' => ReportText.batteryN,
    'inverter' => ReportText.inverterN,
    _ => ReportText.panelN,
  };
  UiText get _photoOfText => switch (_type) {
    'battery' => ReportText.photoOfBattery,
    'inverter' => ReportText.photoOfInverter,
    _ => ReportText.photoOfPanel,
  };
  UiText get _groupPhotosText => switch (_type) {
    'battery' => ReportText.photosOfBatteries,
    'inverter' => ReportText.photosOfInverters,
    _ => ReportText.photosOfPanels,
  };
  UiText get _videosText => switch (_type) {
    'battery' => ReportText.videosOfBatteries,
    'inverter' => ReportText.videosOfInverters,
    _ => ReportText.videosOfPanels,
  };
  String get _icon => switch (_type) {
    'battery' => FieldIcons.battery,
    'inverter' => FieldIcons.zap,
    _ => FieldIcons.hardDrive,
  };

  // ---- Build ----

  FieldPhotoItem _photoItem(String path, String name) => FieldPhotoItem(image: FileImage(File(path)), name: name);

  Widget _capacityField({UnitDraft? unit}) {
    final value = unit?.capacity ?? _sharedCapacity.text;
    final label = context.ui(ReportText.capacity);
    final suffix = _capacityUnit.isEmpty ? null : _capacityUnit;
    if (!_rectification && _prefilledCapacity.isNotEmpty) {
      return FieldInput(
        key: ValueKey('cap-${unit.hashCode}-$value'),
        label: label,
        initialValue: value,
        suffix: suffix,
        prefilled: context.ui(ReportText.filledForYou),
        required: true,
      );
    }
    return FieldInput(
      key: ValueKey('cap-edit-${unit.hashCode}'),
      label: label,
      controller: unit == null ? _sharedCapacity : null,
      initialValue: unit?.capacity,
      suffix: suffix,
      required: true,
      onChanged: (v) => setState(() {
        if (unit != null) unit.capacity = v;
      }),
    );
  }

  Widget _makeField() {
    final label = context.ui(ReportText.make);
    if (_rectification && _brands.isNotEmpty) {
      return FieldDropdown<String>(
        label: label,
        required: true,
        placeholder: context.ui(ReportText.select),
        options: [for (final b in _brands) FieldOption(b.code, b.name)],
        value: _brands.any((b) => b.code == _brand) ? _brand : null,
        onChanged: (v) => setState(() {
          _brand = v;
          _brandName = _brands.firstWhereOrNull((b) => b.code == v)?.name ?? v;
        }),
      );
    }
    return FieldInput(
      key: ValueKey('make-$_brandName'),
      label: label,
      initialValue: _brandName ?? '',
      prefilled: context.ui(ReportText.filledForYou),
      required: true,
    );
  }

  Widget _details() {
    const gap = SizedBox(height: FieldSpace.s4);
    return FieldSectionCard(
      icon: _icon,
      title: context.ui(_detailsTitle),
      collapsible: true,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          FieldCountStepper(
            label: context.ui(_howMany),
            value: _count,
            min: _min,
            max: _max,
            decreaseLabel: context.ui(ReportText.fewer),
            increaseLabel: context.ui(ReportText.more),
            onChanged: (v) => setState(() {
              _count = v;
              _syncUnits();
            }),
          ),
          gap,
          FieldDropdown<String>(
            label: context.ui(ReportText.warranty),
            required: true,
            placeholder: context.ui(ReportText.select),
            options: [for (final w in _warranties) FieldOption(w.duration, '${parseWarrantyYears(w.duration)}')],
            value: _warranty,
            onChanged: (v) => setState(() => _warranty = v),
          ),
          if (_battery) ...[
            gap,
            FieldDropdown<String>(
              label: context.ui(ReportText.batteryType),
              required: true,
              placeholder: context.ui(ReportText.select),
              options: [for (final t in _batteryTypes) FieldOption(t, t)],
              value: _batteryTypes.contains(_batteryType) ? _batteryType : null,
              onChanged: (v) => setState(() => _batteryType = v),
            ),
          ],
          gap,
          FieldInput(
            label: context.ui(ReportText.warrantyStart),
            initialValue: DateFormat('d MMMM y').format(DateTime.now()),
            prefilled: context.ui(ReportText.filledForYou),
          ),
          gap,
          _makeField(),
          if (!_perUnitCapacity) ...[gap, _capacityField()],
          gap,
          FieldPhotoField(
            label: context.ui(_groupPhotosText),
            photos: [for (final ph in _photos) _photoItem(ph.path, ph.name)],
            onAdd: _pickingPhoto ? null : _addGroupPhotos,
            onRemove: (i) => setState(() => _photos = [..._photos]..removeAt(i)),
            addText: context.ui(ReportText.addPhoto),
            addLabel: context.ui(_groupPhotosText),
            removeLabel: context.ui(ReportText.removePhoto),
            doneText: context.ui(ReportText.photoAdded),
            busy: _picking == 'group',
          ),
          gap,
          FieldPhotoField(
            label: '${context.ui(_videosText)} ${context.ui(ReportText.optional)}',
            required: false,
            photos: [for (final v in _videos) FieldPhotoItem.file(name: v.name)],
            onAdd: _pickingPhoto ? null : _addVideo,
            onRemove: (i) => setState(() => _videos = [..._videos]..removeAt(i)),
            addText: context.ui(ReportText.addVideo),
            addLabel: context.ui(_videosText),
            removeLabel: context.ui(ReportText.removeVideo),
            doneText: context.ui(ReportText.photoAdded),
            busy: _picking == 'video',
          ),
        ],
      ),
    );
  }

  Widget _unitCard(int i) {
    final u = _units[i];
    const gap = SizedBox(height: FieldSpace.s4);
    return FieldSectionCard(
      key: ValueKey('unit-$i'),
      icon: FieldIcons.info,
      title: context.uiArgs(_unitN, {'n': i + 1}),
      collapsible: true,
      initiallyOpen: i == 0,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          if (_perUnitCapacity) ...[_capacityField(unit: u), gap],
          FieldInput(
            label: context.ui(ReportText.serialNumber),
            controller: _serials[i],
            placeholder: context.ui(ReportText.fillOrScan),
            required: true,
            onChanged: (v) => setState(() => u.serial = v),
            action: FieldInputAction(
              icon: FieldIcons.scan,
              label: context.ui(ReportText.scan),
              onPressed: () => _scan(i),
            ),
          ),
          gap,
          FieldPhotoField(
            label: context.ui(_photoOfText),
            photos: [if (u.photoPath != null && u.photoPath!.isNotEmpty) _photoItem(u.photoPath!, _fileName(u.photoPath!))],
            onAdd: _pickingPhoto ? null : () => _addUnitPhoto(i),
            onRemove: (_) => setState(() {
              u
                ..photoPath = null
                ..latitude = null
                ..longitude = null;
            }),
            addText: context.ui(ReportText.addPhoto),
            addLabel: context.ui(_photoOfText),
            removeLabel: context.ui(ReportText.removePhoto),
            doneText: context.ui(ReportText.photoAdded),
            max: 1,
            busy: _picking == '$i',
          ),
        ],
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
    final (filled, total) = _progress;
    return FieldPageScaffold(
      header: header,
      bottomNav: appBottomNav(context, AppNavTab.installations),
      body: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          FieldPageTitle(
            context.ui(_title),
            onBack: () => context.router.maybePop(),
            backLabel: context.ui(ShellText.back),
          ),
          const SizedBox(height: FieldSpace.s4),
          if (_loading || _wf == null)
            const Padding(padding: EdgeInsets.all(FieldSpace.s8), child: Center(child: FieldSpinner()))
          else ...[
            FieldProgressBar(value: total == 0 ? 0 : filled / total, caption: context.ui(ReportText.completed)),
            const SizedBox(height: FieldSpace.s4),
            if (widget.fixNotes case final notes? when notes.isNotEmpty) ...[
              ReviewerNotes(notes),
              const SizedBox(height: FieldSpace.s4),
            ],
            _details(),
            for (var i = 0; i < _count; i++) ...[const SizedBox(height: FieldSpace.s3), _unitCard(i)],
            const SizedBox(height: FieldSpace.s6),
            FieldButton(
              label: context.ui(widget.fixNotes != null ? ReportText.save : ReportText.saveNext),
              size: FieldButtonSize.md,
              fullWidth: true,
              processing: _saving,
              onPressed: _complete && !_saving && !_pickingPhoto ? _save : null,
            ),
          ],
        ],
      ),
    );
  }
}
