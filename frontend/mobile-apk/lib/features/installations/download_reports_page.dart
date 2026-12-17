import 'dart:async';

import 'package:dio/dio.dart';

import 'package:field_ui/field_ui.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../blocs/activity_facility/activity_facility.dart';
import '../../blocs/user_type/user_type.dart';
import '../../router/app_router.dart';
import '../../utils/app_logger.dart';
import '../../utils/utils.dart';
import '../home/home_counts.dart';
import '../new_ui_flags.dart';
import '../i18n/download_text.dart';
import '../i18n/installations_text.dart';
import '../i18n/report_text.dart';
import '../i18n/shell_text.dart';
import '../i18n/ui_text.dart';
import '../shell/app_languages.dart';
import '../shell/bottom_nav.dart';
import '../shell/side_menu.dart';
import 'report_download.dart';

/// "Approved in" choices of the design, in days.
const _ranges = <int, UiText>{7: InstallationsText.last7, 30: InstallationsText.last30, 90: InstallationsText.last3m};

/// Design "Download Reports": pick when the reports were approved, projects
/// and districts; the button shows how many match; each PDF is saved into
/// Downloads/E4H, then "Download Completed".
@RoutePage(name: 'FieldDownloadReportsRoute')
class DownloadReportsPage extends StatefulWidget {
  const DownloadReportsPage({super.key});

  @override
  State<DownloadReportsPage> createState() => _DownloadReportsPageState();
}

enum _Phase { pick, downloading, done }

class _DownloadReportsPageState extends State<DownloadReportsPage> {
  final Set<int> _days = {};
  DateTime? _from;
  DateTime? _to;
  final Set<String> _projects = {};
  final Set<String> _districts = {};

  List<DownloadOption> _projectOptions = const [];
  List<DownloadOption> _districtOptions = const [];
  bool _loadingOptions = true;
  bool _optionsFailed = false;

  int? _count;
  bool _counting = false;
  bool _countFailed = false;

  /// The server answered with an error (not a network problem).
  bool _countRefused = false;
  int _countGen = 0;
  Timer? _debounce;

  _Phase _phase = _Phase.pick;
  int _doneN = 0;
  int _total = 0;
  int _failedN = 0;
  int _missing = 0;
  List<DownloadableReport> _failed = const [];

  USER_TYPES get _type => context.read<UserTypeBloc>().state.maybeWhen(
    supervisor: () => USER_TYPES.SUPERVISOR,
    orElse: () => USER_TYPES.FIELD_STAFF,
  );

  @override
  void initState() {
    super.initState();
    _loadOptions();
  }

  @override
  void dispose() {
    _debounce?.cancel();
    super.dispose();
  }

  Future<void> _loadOptions() async {
    setState(() {
      _loadingOptions = true;
      _optionsFailed = false;
    });
    try {
      final statuses = _type == USER_TYPES.SUPERVISOR ? HomeStatuses.supApproved : HomeStatuses.staffApproved;
      final isar = context.read<ActivityFacilityBloc>().isar;
      void show(({List<DownloadOption> projects, List<DownloadOption> districts}) o) {
        _projectOptions = o.projects;
        _districtOptions = o.districts;
        _projects.removeWhere((p) => !o.projects.any((x) => x.id == p));
        _districts.removeWhere((d) => !o.districts.any((x) => x.id == d));
      }

      // The cards saved on the phone first (instant), then the server list.
      try {
        final cached = await downloadOptions(isar, statuses, cachedOnly: true);
        if (!mounted) return;
        if (cached.districts.isNotEmpty) {
          setState(() {
            show(cached);
            _loadingOptions = false;
          });
        }
      } catch (e) {
        AppLogger.instance.info('cached download options failed: $e');
      }
      final o = await downloadOptions(isar, statuses);
      if (!mounted) return;
      setState(() => show(o));
    } catch (e) {
      AppLogger.instance.info('download options failed: $e');
      // Keep the saved-card choices if they are already showing.
      if (mounted) setState(() => _optionsFailed = _districtOptions.isEmpty);
    } finally {
      if (mounted) setState(() => _loadingOptions = false);
    }
  }

  bool get _badRange => _from != null && _to != null && _from!.isAfter(_to!);

  bool get _hasDate => _days.isNotEmpty || (_from != null && _to != null && !_badRange);

  /// With the project filter hidden, no project is sent (the API then
  /// counts all of the user's projects).
  bool get _ready => _hasDate && (!kShowProjectFilter || _projects.isNotEmpty) && _districts.isNotEmpty;

  /// The widest of the ticked ranges and the From–To dates, as the design
  /// counts them; To runs to the end of its day.
  DownloadCriteria get _criteria {
    final now = DateTime.now();
    final froms = <DateTime>[
      for (final d in _days) now.subtract(Duration(days: d)),
      if (_from != null && _to != null && !_badRange) DateTime(_from!.year, _from!.month, _from!.day),
    ];
    final tos = <DateTime>[
      if (_days.isNotEmpty) now,
      if (_from != null && _to != null && !_badRange) DateTime(_to!.year, _to!.month, _to!.day, 23, 59, 59, 999),
    ];
    return DownloadCriteria(
      from: froms.reduce((a, b) => a.isBefore(b) ? a : b),
      to: tos.reduce((a, b) => a.isAfter(b) ? a : b),
      projectIds: kShowProjectFilter ? {..._projects} : const {},
      districtCodes: {..._districts},
    );
  }

  void _changed() {
    setState(() {
      _count = null;
      _countFailed = false;
      _countRefused = false;
    });
    _debounce?.cancel();
    if (!_ready) return;
    _debounce = Timer(const Duration(milliseconds: 300), _recount);
  }

  Future<void> _recount() async {
    final gen = ++_countGen;
    setState(() => _counting = true);
    try {
      final n = await countReports(_criteria);
      if (!mounted || gen != _countGen) return;
      setState(() => _count = n);
    } catch (e) {
      AppLogger.instance.info('download count failed: $e');
      if (mounted && gen == _countGen) {
        setState(() {
          _countFailed = true;
          _countRefused = e is DioException && e.response != null;
        });
      }
    } finally {
      if (mounted && gen == _countGen) setState(() => _counting = false);
    }
  }

  Future<void> _pickDate(bool from) async {
    final now = DateTime.now();
    final picked = await showFieldDatePicker(
      context,
      initial: (from ? _from : _to) ?? now,
      firstDate: DateTime(2020),
      lastDate: now,
      title: context.ui(from ? DownloadText.pickFrom : DownloadText.pickTo),
      cancelLabel: context.ui(ReportText.cancel),
      selectLabel: context.ui(ReportText.pickSelect),
    );
    if (picked == null || !mounted) return;
    if (from) {
      _from = picked;
    } else {
      _to = picked;
    }
    _changed();
  }

  Future<void> _download() async {
    if (!_ready || _phase != _Phase.pick) return;
    setState(() {
      _phase = _Phase.downloading;
      _doneN = 0;
      _failedN = 0;
      _total = _count ?? 0;
    });
    try {
      final list = await listReports(_criteria);
      if (!mounted) return;
      if (list.truncated) {
        setState(() => _phase = _Phase.pick);
        await showFieldModal<void>(
          context,
          builder: (dialogContext) => FieldModal(
            icon: FieldModalIcon.warning,
            iconName: FieldIcons.alert,
            title: context.ui(DownloadText.tooMany),
            body: context.uiArgs(DownloadText.tooManyBody, {'max': kMaxDownloadReports}),
            actions: [FieldButton(label: context.ui(DownloadText.ok), onPressed: () => Navigator.of(dialogContext).pop())],
          ),
        );
        return;
      }
      _missing = list.missing;
      await _fetchAll(list.reports);
    } catch (e) {
      AppLogger.instance.info('download list failed: $e');
      if (!mounted) return;
      setState(() => _phase = _Phase.pick);
      showFieldToast(
        context,
        title: context.ui(DownloadText.failed),
        body: context.ui(DownloadText.failedBody),
        tone: FieldTone.error,
      );
    }
  }

  /// One by one, so progress shows and one bad file does not stop the rest.
  Future<void> _fetchAll(List<DownloadableReport> reports) async {
    setState(() {
      _phase = _Phase.downloading;
      _total = reports.length;
      _doneN = 0;
      _failedN = 0;
    });
    final failed = <DownloadableReport>[];
    for (final r in reports) {
      try {
        await saveReportPdf(r.fileStoreId, reportFileName(r.facilityName, r.activityFacilityId));
        if (mounted) setState(() => _doneN++);
      } catch (e) {
        AppLogger.instance.info('report download failed (${r.activityFacilityId}): $e');
        failed.add(r);
        if (mounted) setState(() => _failedN++);
      }
      if (!mounted) return;
    }
    setState(() {
      _failed = failed;
      _phase = _Phase.done;
    });
  }

  Widget _checks(List<(String, String)> options, Set<String> picked) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      for (final (i, o) in options.indexed) ...[
        if (i > 0) const SizedBox(height: FieldSpace.s4),
        FieldCheckbox(
          dense: true,
          label: o.$2,
          value: picked.contains(o.$1),
          onChanged: _phase == _Phase.pick
              ? (v) {
                  v ? picked.add(o.$1) : picked.remove(o.$1);
                  _changed();
                }
              : null,
        ),
      ],
    ],
  );

  Widget _optionsBody(List<DownloadOption> options, Set<String> picked) {
    if (_loadingOptions) {
      return const Padding(padding: EdgeInsets.all(FieldSpace.s4), child: Center(child: FieldSpinner(size: 24)));
    }
    if (_optionsFailed) return FieldNotice(context.ui(DownloadText.optionsFailed), tone: FieldTone.warning);
    if (options.isEmpty) return FieldNotice.hint(context.ui(DownloadText.noOptions));
    return _checks([for (final o in options) (o.id, o.label)], picked);
  }

  Widget _picker() {
    final dateChecks = Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        for (final (i, e) in _ranges.entries.indexed) ...[
          if (i > 0) const SizedBox(height: FieldSpace.s4),
          FieldCheckbox(
            dense: true,
            label: context.ui(e.value),
            value: _days.contains(e.key),
            onChanged: _phase == _Phase.pick
                ? (v) {
                    v ? _days.add(e.key) : _days.remove(e.key);
                    _changed();
                  }
                : null,
          ),
        ],
      ],
    );
    final dl = _phase == _Phase.downloading;
    final n = _count;
    final label = dl
        ? (_total > 0
              ? context.uiArgs(DownloadText.downloadingOf, {'n': _doneN + _failedN + 1 > _total ? _total : _doneN + _failedN + 1, 'total': _total})
              : context.ui(DownloadText.downloading))
        : !_ready || n == null || n == 0
        ? context.ui(DownloadText.downloadReports)
        : n == 1
        ? context.ui(DownloadText.downloadOne)
        : context.uiArgs(DownloadText.downloadN, {'n': n});
    final String? hint = !_ready
        ? context.ui(_badRange ? DownloadText.badRange : DownloadText.pickEach)
        : _counting
        ? context.ui(DownloadText.counting)
        : _countFailed
        ? context.ui(_countRefused ? DownloadText.countRefused : DownloadText.countFailed)
        : n == 0
        ? context.ui(DownloadText.noneMatch)
        : null;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        FieldSectionCard(
          icon: FieldIcons.calendar,
          title: context.ui(DownloadText.selectDate),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(context.ui(DownloadText.approvedIn), style: FieldText.body10),
              const SizedBox(height: FieldSpace.s2),
              dateChecks,
              const SizedBox(height: FieldSpace.s4),
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Expanded(
                    child: FieldPickerField(
                      label: context.ui(DownloadText.from),
                      valueText: _from == null ? null : fieldDateText(_from!),
                      placeholder: context.ui(DownloadText.datePlaceholder),
                      onTap: _phase == _Phase.pick ? () => _pickDate(true) : null,
                    ),
                  ),
                  const SizedBox(width: FieldSpace.s3),
                  Expanded(
                    child: FieldPickerField(
                      label: context.ui(DownloadText.to),
                      valueText: _to == null ? null : fieldDateText(_to!),
                      placeholder: context.ui(DownloadText.datePlaceholder),
                      error: _badRange ? '' : null,
                      onTap: _phase == _Phase.pick ? () => _pickDate(false) : null,
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
        if (kShowProjectFilter) ...[
          const SizedBox(height: FieldSpace.s4),
          FieldSectionCard(
            icon: FieldIcons.clipboardList,
            title: context.ui(DownloadText.selectProject),
            child: _optionsBody(_projectOptions, _projects),
          ),
        ],
        const SizedBox(height: FieldSpace.s4),
        FieldSectionCard(
          icon: FieldIcons.mapPin,
          title: context.ui(DownloadText.selectDistrict),
          child: _optionsBody(_districtOptions, _districts),
        ),
        const SizedBox(height: FieldSpace.s3),
        FieldButton(
          label: label,
          size: FieldButtonSize.md,
          fullWidth: true,
          processing: dl || _counting,
          onPressed: _ready && !dl && !_counting && (n ?? 0) > 0 ? _download : null,
        ),
        if (hint != null && !dl) ...[
          const SizedBox(height: FieldSpace.s2),
          Text(
            hint,
            textAlign: TextAlign.center,
            style: FieldText.caption.copyWith(color: FieldColors.textSecondary),
          ),
        ],
      ],
    );
  }

  Widget _result() {
    final all = _failedN == 0 && _doneN > 0;
    final none = _doneN == 0;
    return FieldOutcomeView(
      top: FieldResultIcon(success: !none),
      title: context.ui(all ? DownloadText.completed : none ? DownloadText.failedAll : DownloadText.partial),
      message: all
          ? (_doneN == 1 ? context.ui(DownloadText.completedOne) : context.uiArgs(DownloadText.completedN, {'n': _doneN}))
          : none
          ? context.ui(DownloadText.failedAllBody)
          : context.uiArgs(DownloadText.partialBody, {'n': _doneN, 'total': _total}),
      detail: [
        if (_doneN > 0) context.uiArgs(DownloadText.savedIn, {'folder': kDownloadFolder}),
        if (_missing > 0) context.uiArgs(DownloadText.missing, {'n': _missing}),
      ].join('\n').nullIfEmpty,
      actions: [
        if (!all)
          FieldButton.secondary(
            label: context.ui(DownloadText.tryAgain),
            fullWidth: true,
            onPressed: () => _fetchAll(_failed),
          ),
        FieldButton(label: context.ui(DownloadText.done), fullWidth: true, onPressed: () => context.router.maybePop()),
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
    final done = _phase == _Phase.done;
    return PopScope(
      // Leaving mid-download would stop it half way.
      canPop: _phase != _Phase.downloading,
      child: FieldPageScaffold(
        header: header,
        bottomNav: appBottomNav(context, AppNavTab.installations),
        onRefresh: done ? null : _loadOptions,
        body: done
            ? Padding(padding: const EdgeInsets.only(top: FieldSpace.s4), child: _result())
            : Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  FieldPageTitle(
                    context.ui(DownloadText.title),
                    onBack: _phase == _Phase.downloading ? null : () => context.router.maybePop(),
                    backLabel: context.ui(ShellText.back),
                  ),
                  const SizedBox(height: FieldSpace.s4),
                  _picker(),
                ],
              ),
      ),
    );
  }
}

extension on String {
  String? get nullIfEmpty => isEmpty ? null : this;
}
