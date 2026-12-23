import 'dart:async';

import 'package:field_ui/field_ui.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../blocs/activity_facility/activity_facility.dart';
import '../../blocs/app_init/app_init.dart';
import '../../blocs/asset_submission/asset_submission.dart';
import '../../blocs/auth/authbloc.dart';
import '../../repositories/activity_facility_repo.dart';
import '../../router/app_router.dart';
import '../../utils/utils.dart';
import '../shell/field_mdms_gate.dart';
import '../new_ui_flags.dart';
import '../i18n/installations_text.dart';
import '../i18n/shell_text.dart';
import '../i18n/ui_text.dart';
import '../shell/app_languages.dart';
import '../shell/one_sheet.dart';
import '../shell/bottom_nav.dart';
import '../shell/side_menu.dart';
import '../shell/user_modules.dart';
import 'installation_actions.dart';
import 'installation_bookmarks.dart';
import 'installation_card_view.dart';
import 'installation_item.dart';
import 'installations_data.dart';
import 'report_download_action.dart';

/// Bookmarks of the signed-in user for installation work of [type].
InstallationBookmarks installationBookmarksFor(BuildContext context, USER_TYPES type) {
  final user = context.read<AuthBloc>().state.maybeWhen(authenticated: (_, __, u) => u, orElse: () => null);
  return InstallationBookmarks(userId: user?.uuid ?? user?.userName ?? '', type: type);
}

/// Shows a toast for a bookmark result; returns nothing.
void toastBookmark(BuildContext context, BookmarkResult r) {
  if (r == BookmarkResult.added) {
    showFieldToast(context, title: context.ui(InstallationsText.bookmarkAdded), tone: FieldTone.success);
  } else if (r == BookmarkResult.removed) {
    showFieldToast(context, title: context.ui(InstallationsText.bookmarkRemoved));
  } else if (r == BookmarkResult.offline) {
    showFieldToast(context, title: context.ui(InstallationsText.bookmarkOnline), tone: FieldTone.warning);
  } else if (r == BookmarkResult.failed) {
    showFieldToast(context, title: context.ui(InstallationsText.bookmarkFailed), tone: FieldTone.error);
  }
}

/// New Installations list: tabs by workflow stage, search, sort, filter,
/// cards with bookmark and the next action.
@RoutePage(name: 'FieldInstallationsRoute')
class FieldInstallationsPage extends StatefulWidget {
  const FieldInstallationsPage({super.key, @QueryParam('tab') this.initialTab});

  /// [InstallationTab] name, e.g. "rejected".
  final String? initialTab;

  @override
  State<FieldInstallationsPage> createState() => _FieldInstallationsPageState();
}

class _FieldInstallationsPageState extends State<FieldInstallationsPage>
    with AutoRouteAwareStateMixin<FieldInstallationsPage>, OneSheetAtATime<FieldInstallationsPage> {
  late final USER_TYPES _type = UserModules.of(context).installation ?? USER_TYPES.FIELD_STAFF;
  late final List<InstallationTab> _tabs = tabsFor(_type);
  late InstallationTab _tab = _tabs.firstWhere((t) => t.name == widget.initialTab, orElse: () => _tabs.first);
  late final Map<InstallationTab, InstallationsTabData> _data = {
    for (final t in _tabs)
      t: InstallationsTabData(isar: context.read<ActivityFacilityBloc>().isar, tab: t, type: _type),
  };
  late final InstallationBookmarks _bookmarks = installationBookmarksFor(context, _type);
  final _search = TextEditingController();
  /// The chosen sort is kept for this app session, so it survives leaving
  /// and reopening the list.
  static InstallationSort _lastSort = InstallationSort.newest;

  InstallationQuery _q = InstallationQuery(sort: _lastSort);
  Timer? _debounce;
  String? _expanded;
  String? _submitting;
  String? _downloading;
  bool _opened = false;

  @override
  void initState() {
    super.initState();
    for (final d in _data.values) {
      d.addListener(_changed);
    }
    _bookmarks.addListener(_changed);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      unawaited(_bookmarks.load());
      _reloadAll();
    });
  }

  @override
  void didUpdateWidget(covariant FieldInstallationsPage oldWidget) {
    super.didUpdateWidget(oldWidget);
    // The same list opened again (Home card, bottom bar) with another tab:
    // show that tab and load fresh numbers.
    if (widget.initialTab == oldWidget.initialTab) return;
    final InstallationTab? next = _tabs.where((t) => t.name == widget.initialTab).firstOrNull;
    if (next == null) return;
    _tab = next;
    unawaited(_bookmarks.load());
    _reloadAll();
  }

  @override
  void didPopNext() {
    // Back from a report screen: numbers and stages may have changed.
    if (!_opened) return;
    _opened = false;
    unawaited(_bookmarks.load());
    _reloadAll();
  }

  @override
  void dispose() {
    _debounce?.cancel();
    _search.dispose();
    for (final d in _data.values) {
      d.dispose();
    }
    _bookmarks.dispose();
    super.dispose();
  }

  void _changed() {
    if (mounted) setState(() {});
  }

  /// The open tab loads its list; the others only fetch their number (each
  /// list reply is large) and load when opened.
  void _reloadAll() {
    for (final e in _data.entries) {
      unawaited(e.key == _tab ? e.value.reload(_q) : e.value.refreshCount(_q));
    }
  }

  void _selectTab(InstallationTab t) {
    setState(() => _tab = t);
    final d = _data[t]!;
    if (d.needsLoad) unawaited(d.reload(_q));
  }

  void _setQuery(InstallationQuery q, {bool reload = true}) {
    final serverChanged = q.text.trim() != _q.text.trim() ||
        q.serverSortBy != _q.serverSortBy ||
        q.serverDirection != _q.serverDirection ||
        q.serverFilterKey != _q.serverFilterKey;
    _lastSort = q.sort;
    setState(() => _q = q);
    if (reload && serverChanged) _reloadAll();
  }

  void _onSearch(String text) {
    _debounce?.cancel();
    _debounce = Timer(const Duration(milliseconds: 400), () => _setQuery(_q.copyWith(text: text)));
  }

  void _clearAll() {
    _search.clear();
    _setQuery(const InstallationQuery().copyWith(sort: _q.sort));
  }

  Future<void> _pickSort() => oneSheet(_pickSortNow);

  Future<void> _pickSortNow() async {
    final labels = {
      InstallationSort.newest: InstallationsText.sortNewest,
      InstallationSort.oldest: InstallationsText.sortOldest,
      InstallationSort.name: InstallationsText.sortName,
      InstallationSort.place: InstallationsText.sortPlace,
    };
    final s = await showFieldSortSheet<InstallationSort>(
      context,
      title: context.ui(InstallationsText.sortTitle),
      options: [for (final e in labels.entries) FieldOption(e.key, context.ui(e.value))],
      current: _q.sort,
      cancelLabel: context.ui(InstallationsText.cancel),
      applyLabel: context.ui(InstallationsText.apply),
    );
    if (s != null && mounted) _setQuery(_q.copyWith(sort: s));
  }

  /// Filter choices from activities/_filter-options, kept for the page.
  InstallationFilterOptions? _serverOptions;

  /// Server choices online; the loaded (offline: saved) cards' choices when
  /// offline or when the server can't be reached.
  Future<InstallationFilterOptions?> _filterOptions(InstallationsTabData d) async {
    if (d.fromCache) return null;
    if (_serverOptions != null) return _serverOptions;
    try {
      final o = await ActivityFacilityRemoteRepository().filterOptions(locale: currentLanguage(context));
      return _serverOptions = o;
    } catch (_) {
      return null;
    }
  }

  Future<void> _pickFilters() => oneSheet(_pickFiltersNow);

  Future<void> _pickFiltersNow() async {
    final d = _data[_tab]!;
    final server = await _filterOptions(d);
    if (!mounted) return;
    List<FieldOption<String>> opts(String key) {
      final list = switch (key) {
        InstallationFilter.project when server != null => server.projects,
        InstallationFilter.district when server != null => server.districts,
        InstallationFilter.block when server != null => server.blocks,
        _ => d.localOptions(key),
      };
      final sorted = [...list]..sort((a, b) => a.name.toLowerCase().compareTo(b.name.toLowerCase()));
      return [for (final c in sorted) FieldOption(c.code, c.name)];
    }
    final f = await showFieldFilterSheet(
      context,
      categories: [
        if (kShowProjectFilter)
          FieldFilterCategory(
            key: InstallationFilter.project,
            label: context.ui(InstallationsText.fProject),
            options: opts('project'),
          ),
        FieldFilterCategory(
          key: InstallationFilter.district,
          label: context.ui(InstallationsText.fDistrict),
          options: opts('district'),
        ),
        FieldFilterCategory(
          key: InstallationFilter.block,
          label: context.ui(InstallationsText.fBlock),
          options: opts('block'),
        ),
        // When the installation was assigned (assignedFrom).
        FieldFilterCategory(
          key: InstallationFilter.date,
          label: context.ui(InstallationsText.fDate),
          options: [
            FieldOption('7', context.ui(InstallationsText.last7)),
            FieldOption('30', context.ui(InstallationsText.last30)),
            FieldOption('92', context.ui(InstallationsText.last3m)),
          ],
        ),
      ],
      selected: _q.filters,
      strings: FieldFilterStrings(
        title: context.ui(InstallationsText.filterTitle),
        clearAll: context.ui(InstallationsText.filterClear),
        cancel: context.ui(InstallationsText.cancel),
        apply: context.ui(InstallationsText.filterApply),
        search: context.ui(InstallationsText.filterSearch),
        noMatches: context.ui(InstallationsText.filterNoMatch),
      ),
    );
    if (f != null && mounted) _setQuery(_q.copyWith(filters: f));
  }

  Future<void> _open(InstallationFacts f, InstallationStatus s) async {
    _opened = true;
    await openInstallation(context, f.wf, s, _type);
  }

  void _submitNow(InstallationFacts f) {
    if (_submitting != null) return;
    setState(() => _submitting = f.id);
    context.read<AssetSubmissionBloc>().add(
      AssetSubmissionEvent.submitAll(
        activityFacilityId: f.id,
        facilityId: f.wf.activityFacility.facility?.facilityId ?? '',
        userType: _type.name,
      ),
    );
  }

  void _onSubmission(BuildContext context, AssetSubmissionState state) {
    if (_submitting == null) return;
    state.whenOrNull(
      success: () {
        setState(() => _submitting = null);
        showFieldToast(context, title: context.ui(InstallationsText.sent), tone: FieldTone.success);
        _reloadAll();
      },
      failure: (_) {
        setState(() => _submitting = null);
        showFieldToast(
          context,
          title: context.ui(InstallationsText.notSent),
          body: context.ui(InstallationsText.notSentBody),
          tone: FieldTone.error,
        );
        _reloadAll();
      },
    );
  }

  Future<void> _toggleBookmark(InstallationFacts f) async {
    final r = await _bookmarks.toggle(f.wf);
    if (mounted) toastBookmark(context, r);
  }

  String _countText(int n) =>
      n == 1 ? context.ui(InstallationsText.countOne) : context.uiArgs(InstallationsText.count, {'n': n});

  /// Tab number: the server's total, or offline with filters on, the
  /// filtered count of every saved card (the whole saved copy is loaded).
  int? _tabCount(InstallationsTabData d) {
    if (d.fromCache && !d.needsLoad && _q.filterCount > 0) return d.visible(_q).length;
    // Online the server count already holds Project, District and Block.
    return d.total;
  }

  Widget _pane(BuildContext context, InstallationTab tab) {
    final d = _data[tab]!;
    final items = d.visible(_q);
    // The server total holds only while nothing is filtered on the phone.
    // Offline the whole saved copy is loaded, so the filtered list is complete.
    final n = (!d.fromCache || _q.filterCount == 0) && d.total != null ? d.total! : items.length;
    // A tab whose list is not loaded yet (only its count) shows the spinner,
    // not "no installations", while it is swiped into view.
    final waiting = (d.loading || d.needsLoad) && items.isEmpty;
    return FieldListPane(
      loading: waiting,
      loadingMore: d.loadingMore,
      hasMore: d.hasMore,
      onLoadMore: () => d.loadMore(_q),
      onRefresh: () => d.reload(_q),
      countText: waiting ? null : _countText(n),
      trailing:
          kNewUiDownloadReports && tab == InstallationTab.approved && items.isNotEmpty
              ? FieldButton.tertiary(
                label: context.ui(InstallationsText.download),
                iconLeft: FieldIcons.download,
                size: FieldButtonSize.sm,
                onPressed: () => context.router.push(const FieldDownloadReportsRoute()),
              )
              : null,
      notice: d.fromCache ? FieldNotice(context.ui(InstallationsText.offline), tone: FieldTone.warning) : null,
      empty:
          d.failed
              ? FieldEmptyState(
                title: context.ui(InstallationsText.loadFailed),
                icon: FieldIcons.alertCircle,
                actionLabel: context.ui(InstallationsText.retry),
                onAction: () => d.reload(_q),
              )
              : _q.isEmpty
              ? FieldEmptyState(title: context.ui(InstallationsText.emptyTitle))
              : FieldEmptyState(
                title: context.ui(InstallationsText.noMatchTitle),
                icon: FieldIcons.search,
                actionLabel: context.ui(InstallationsText.clearAll),
                onAction: _clearAll,
              ),
      items: [for (final f in items) _card(f, d)],
    );
  }

  Widget _card(InstallationFacts f, InstallationsTabData d) {
    final progress = d.progress[f.id] ?? 0;
    final status = statusOf(f.wf, _type, localUnsent: d.localIds.contains(f.id), progress: progress);
    return InstallationCardView(
      key: ValueKey('${d.tab.name}-${f.id}'),
      facts: f,
      status: status,
      progress: progress,
      expanded: _expanded == '${d.tab.name}-${f.id}',
      onToggle:
          () => setState(() {
            final k = '${d.tab.name}-${f.id}';
            _expanded = _expanded == k ? null : k;
          }),
      onOpen: () => _open(f, status),
      bookmarked: _bookmarks.ids.contains(f.id),
      bookmarkBusy: _bookmarks.busy.contains(f.id),
      onBookmark: () => _toggleBookmark(f),
      submitting: _submitting == f.id,
      onSubmitNow: _submitting == null ? () => _submitNow(f) : null,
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

  @override
  Widget build(BuildContext context) {
    return BlocListener<AssetSubmissionBloc, AssetSubmissionState>(
      listener: _onSubmission,
      child: FieldMdmsGate(
        module: MdmsModule.installation,
        child: FieldTabbedListScreen<InstallationTab>(
          header: FieldAppHeader(
            onMenu: () => openSideMenu(context),
            menuLabel: context.ui(ShellText.menu),
            languages: appLanguages(context),
            currentLanguage: currentLanguage(context),
            onLanguageChanged: (code) => switchLanguage(context, code),
            languageLabel: context.ui(ShellText.changeLanguage),
          ),
          title: context.ui(InstallationsText.title),
          onBack: context.router.canPop() ? () => context.router.maybePop() : null,
          backLabel: context.ui(ShellText.back),
          search: FieldSearchBar(
            controller: _search,
            onChanged: _onSearch,
            onSubmitted: (t) {
              _debounce?.cancel();
              _setQuery(_q.copyWith(text: t));
            },
            placeholder: context.ui(InstallationsText.search),
            clearLabel: context.ui(InstallationsText.clearSearch),
          ),
          tools: [
            FieldIconButton(
              icon: FieldIcons.arrowUpDown,
              label: context.ui(InstallationsText.sort),
              variant: FieldIconButtonVariant.secondary,
              size: FieldIconButtonSize.sm,
              compactHitArea: true,
              active: _q.sort != InstallationSort.newest,
              onPressed: _pickSort,
            ),
            FieldIconButton(
              icon: FieldIcons.filter,
              label: context.ui(InstallationsText.filter),
              variant: FieldIconButtonVariant.secondary,
              size: FieldIconButtonSize.sm,
              compactHitArea: true,
              badge: _q.filterCount,
              onPressed: _pickFilters,
            ),
          ],
          tabs: [for (final t in _tabs) FieldTabItem(value: t, label: context.ui(tabLabel(t)), count: _tabCount(_data[t]!))],
          value: _tab,
          onTabChanged: _selectTab,
          paneBuilder: _pane,
          bottomNav: appBottomNav(context, AppNavTab.installations),
        ),
      ),
    );
  }
}
