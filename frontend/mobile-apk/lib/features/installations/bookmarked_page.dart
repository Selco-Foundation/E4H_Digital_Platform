import 'dart:async';

import 'package:field_ui/field_ui.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../blocs/activity_facility/activity_facility.dart';
import '../../blocs/auth/authbloc.dart';
import '../../blocs/scheduled_visit/scheduled_visit.dart';
import '../../model/scheduled_visit/scheduled_visit.dart';
import '../amc/amc_actions.dart';
import '../amc/amc_bookmarks.dart';
import '../amc/amc_card_view.dart';
import '../amc/amc_data.dart';
import '../amc/amc_item.dart';
import '../i18n/amc_text.dart';
import '../../model/activity_facility_workflow/activity_facility_workflow.dart';
import '../../router/app_router.dart';
import '../../utils/utils.dart';
import '../i18n/installations_text.dart';
import '../i18n/shell_text.dart';
import '../i18n/ui_text.dart';
import '../shell/app_languages.dart';
import '../shell/bottom_nav.dart';
import '../shell/side_menu.dart';
import '../shell/user_modules.dart';
import 'installation_actions.dart';
import 'installation_bookmarks.dart';
import 'installation_card_view.dart';
import 'installation_item.dart';
import 'installations_data.dart';
import 'installations_page.dart';
import 'report_download_action.dart';

/// Bookmarked installations and AMC visits (final prototype: a tab each
/// for users with both roles), read from the phone (work with no network).
@RoutePage(name: 'FieldBookmarkedRoute')
class FieldBookmarkedPage extends StatefulWidget {
  const FieldBookmarkedPage({super.key, this.amc = false});

  /// Opens on the AMC tab (from the AMC Home "Bookmarked" row).
  final bool amc;

  @override
  State<FieldBookmarkedPage> createState() => _FieldBookmarkedPageState();
}

class _FieldBookmarkedPageState extends State<FieldBookmarkedPage> with AutoRouteAwareStateMixin<FieldBookmarkedPage> {
  String? _downloading;

  late final USER_TYPES _type = UserModules.of(context).installation ?? USER_TYPES.FIELD_STAFF;
  late final InstallationBookmarks _bookmarks = installationBookmarksFor(context, _type);
  final _search = TextEditingController();
  Timer? _debounce;
  List<ActivityFacilityWorkflow>? _items;
  Set<String> _unsent = {};
  Map<String, double> _progress = {};
  String? _expanded;
  bool _opened = false;

  late final UserModules _modules = UserModules.of(context);

  /// AMC tab shown (AMC-only users always).
  late bool _amc = (_modules.installation == null && _modules.amc) || (widget.amc && _modules.amc);
  late final AmcBookmarks _amcMarks = AmcBookmarks(
    userId: context.read<AuthBloc>().state.maybeWhen(
      authenticated: (_, __, u) => u?.uuid ?? u?.userName ?? '',
      orElse: () => '',
    ),
  );
  List<ScheduledVisit>? _amcItems;
  ({Set<String> started, Set<String> failedSend, Map<String, double> progress}) _amcLocal = (
    started: const <String>{},
    failedSend: const <String>{},
    progress: const <String, double>{},
  );

  @override
  void initState() {
    super.initState();
    _bookmarks.addListener(_changed);
    _amcMarks.addListener(_changed);
    WidgetsBinding.instance.addPostFrameCallback((_) => _load());
  }

  @override
  void didPopNext() {
    if (!_opened) return;
    _opened = false;
    unawaited(_load());
  }

  @override
  void dispose() {
    _debounce?.cancel();
    _search.dispose();
    _bookmarks.dispose();
    _amcMarks.dispose();
    super.dispose();
  }

  void _changed() {
    if (mounted) setState(() {});
  }

  Future<void> _load() => _amc ? _loadAmc() : _loadInstallations();

  Future<void> _loadAmc() async {
    await _amcMarks.load();
    List<ScheduledVisit> items;
    try {
      items = await _amcMarks.repo.list(query: _search.text.trim());
    } catch (_) {
      items = const [];
    }
    if (!mounted) return;
    final local = await readAmcLocalState(context.read<ScheduledVisitBloc>().isar, items);
    if (!mounted) return;
    setState(() {
      _amcItems = items;
      _amcLocal = local;
    });
  }

  Future<void> _removeAmc(AmcFacts f) async {
    final r = await _amcMarks.toggle(f.visit);
    if (!mounted) return;
    toastBookmark(context, r);
    if (r.changed) unawaited(_loadAmc());
  }

  Widget _amcCard(AmcFacts f) {
    final status = amcStatusOf(f.visit, started: _amcLocal.started.contains(f.id));
    final key = 'amc-${f.id}';
    return AmcCardView(
      key: ValueKey(key),
      facts: f,
      status: status,
      progress: _amcLocal.progress[f.id] ?? 0,
      failedSend: _amcLocal.failedSend.contains(f.id),
      expanded: _expanded == key,
      onToggle: () => setState(() => _expanded = _expanded == key ? null : key),
      bookmarked: _amcMarks.ids.contains(f.id),
      bookmarkBusy: _amcMarks.busy.contains(f.id),
      onBookmark: () => _removeAmc(f),
      onOpen: () {
        _opened = true;
        openAmcVisit(context, f.visit, status);
      },
      onResend: () {
        _opened = true;
        resendAmcVisit(context, f.visit);
      },
    );
  }

  Future<void> _loadInstallations() async {
    await _bookmarks.load();
    List<ActivityFacilityWorkflow> items;
    try {
      items = await _bookmarks.list(query: _search.text.trim());
    } catch (_) {
      items = const [];
    }
    if (!mounted) return;
    final local = await readLocalState(
      context.read<ActivityFacilityBloc>().isar,
      _type,
      items.map((e) => e.activityFacility.id),
    );
    if (!mounted) return;
    setState(() {
      _items = items;
      _unsent = local.unsent;
      _progress = local.progress;
    });
  }

  Future<void> _remove(InstallationFacts f) async {
    final r = await _bookmarks.toggle(f.wf);
    if (!mounted) return;
    toastBookmark(context, r);
    if (r.changed) unawaited(_load());
  }

  Widget _card(InstallationFacts f) {
    final p = _progress[f.id] ?? 0;
    final status = statusOf(f.wf, _type, localUnsent: _unsent.contains(f.id), progress: p);
    return InstallationCardView(
      key: ValueKey(f.id),
      facts: f,
      status: status,
      progress: p,
      expanded: _expanded == f.id,
      onToggle: () => setState(() => _expanded = _expanded == f.id ? null : f.id),
      onOpen: () {
        _opened = true;
        openInstallation(context, f.wf, status, _type);
      },
      bookmarked: _bookmarks.ids.contains(f.id),
      bookmarkBusy: _bookmarks.busy.contains(f.id),
      onBookmark: () => _remove(f),
      // Sending goes through the Installations list or the report itself.
      onSubmitNow: () {
        _opened = true;
        openInstallation(context, f.wf, status, _type);
      },
      downloading: _downloading == f.id,
      onDownload: _downloading == null ? () => _download(f) : null,
    );
  }

  Future<void> _download(InstallationFacts f) async {
    setState(() => _downloading = f.id);
    try {
      await downloadOneReport(context, f.wf);
    } finally {
      if (mounted) setState(() => _downloading = null);
    }
  }

  List<Widget> _installationList(List<ActivityFacilityWorkflow>? items, int n) => [
    if (items == null)
      const Padding(padding: EdgeInsets.all(FieldSpace.s8), child: Center(child: FieldSpinner()))
    else if (items.isEmpty)
      FieldEmptyState(
        title: context.ui(_search.text.trim().isEmpty ? InstallationsText.emptyTitle : InstallationsText.noMatchTitle),
        icon: FieldIcons.bookmark,
      )
    else ...[
      Text(
        n == 1 ? context.ui(InstallationsText.countOne) : context.uiArgs(InstallationsText.count, {'n': n}),
        style: FieldText.body7,
      ),
      const SizedBox(height: FieldSpace.s3),
      for (final wf in items) ...[_card(InstallationFacts(wf)), const SizedBox(height: FieldSpace.s3)],
    ],
  ];

  List<Widget> _amcList() {
    final items = _amcItems;
    final n = items?.length ?? 0;
    return [
      if (items == null)
        const Padding(padding: EdgeInsets.all(FieldSpace.s8), child: Center(child: FieldSpinner()))
      else if (items.isEmpty)
        FieldEmptyState(
          title: context.ui(_search.text.trim().isEmpty ? AmcText.empty : AmcText.noMatch),
          icon: FieldIcons.bookmark,
        )
      else ...[
        Text(n == 1 ? context.ui(AmcText.countOne) : context.uiArgs(AmcText.count, {'n': n}), style: FieldText.body7),
        const SizedBox(height: FieldSpace.s3),
        for (final v in items) ...[_amcCard(AmcFacts(v)), const SizedBox(height: FieldSpace.s3)],
      ],
    ];
  }

  @override
  Widget build(BuildContext context) {
    final items = _items;
    final n = items?.length ?? 0;
    return FieldPageScaffold(
      header: FieldAppHeader(
        onMenu: () => openSideMenu(context),
        menuLabel: context.ui(ShellText.menu),
        languages: appLanguages(context),
        currentLanguage: currentLanguage(context),
        onLanguageChanged: (code) => switchLanguage(context, code),
        languageLabel: context.ui(ShellText.changeLanguage),
      ),
      onRefresh: _load,
      bottomNav: appBottomNav(context, AppNavTab.home),
      body: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          FieldPageTitle(
            context.ui(_amc ? AmcText.bookmarksTitle : InstallationsText.bookmarkedTitle),
            onBack: context.router.canPop() ? () => context.router.maybePop() : null,
            backLabel: context.ui(ShellText.back),
          ),
          const SizedBox(height: FieldSpace.s4),
          FieldSearchBar(
            controller: _search,
            placeholder: context.ui(_amc ? AmcText.search : InstallationsText.search),
            clearLabel: context.ui(InstallationsText.clearSearch),
            onChanged: (_) {
              _debounce?.cancel();
              _debounce = Timer(const Duration(milliseconds: 300), _load);
            },
          ),
          const SizedBox(height: FieldSpace.s4),
          FieldNotice.hint(context.ui(InstallationsText.bookmarkedHint)),
          const SizedBox(height: FieldSpace.s4),
          if (_modules.both) ...[
            FieldTabs<bool>(
              items: [
                FieldTabItem(value: false, label: context.ui(HomeText.tabInstallation)),
                FieldTabItem(value: true, label: context.ui(HomeText.tabAmc)),
              ],
              value: _amc,
              onChanged: (v) {
                if (v == _amc) return;
                setState(() {
                  _amc = v;
                  _expanded = null;
                });
                unawaited(_load());
              },
            ),
            const SizedBox(height: FieldSpace.s4),
          ],
          if (_amc) ..._amcList() else ..._installationList(items, n),
        ],
      ),
    );
  }
}
