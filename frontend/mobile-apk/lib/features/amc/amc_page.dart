import 'dart:async';

import 'package:field_ui/field_ui.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../blocs/app_init/app_init.dart';
import '../../blocs/auth/authbloc.dart';
import '../../blocs/scheduled_visit/scheduled_visit.dart';
import '../../router/app_router.dart';
import '../i18n/amc_text.dart';
import '../i18n/installations_text.dart';
import '../i18n/shell_text.dart';
import '../i18n/ui_text.dart';
import '../installations/installation_bookmarks.dart';
import '../shell/app_languages.dart';
import '../shell/one_sheet.dart';
import '../shell/bottom_nav.dart';
import '../shell/field_mdms_gate.dart';
import '../shell/side_menu.dart';
import 'amc_actions.dart';
import 'amc_bookmarks.dart';
import 'amc_data.dart';
import 'amc_item.dart';
import 'amc_card_view.dart';

/// New AMC list (A1): the old New AMC Report, Pending (OTP) Approval and
/// Inbox lists as tabs, with search, sort, bookmarks and the next action.
/// Reports still open in the old AMC screens until A2 / A3.
@RoutePage(name: 'FieldAmcRoute')
class FieldAmcPage extends StatefulWidget {
  const FieldAmcPage({super.key, @QueryParam('tab') this.initialTab});

  /// [AmcTab] name, e.g. "rejected".
  final String? initialTab;

  @override
  State<FieldAmcPage> createState() => _FieldAmcPageState();
}

class _FieldAmcPageState extends State<FieldAmcPage> with AutoRouteAwareStateMixin<FieldAmcPage>, OneSheetAtATime<FieldAmcPage> {
  late AmcTab _tab = AmcTab.values.firstWhere((t) => t.name == widget.initialTab, orElse: () => AmcTab.assigned);
  late final Map<AmcTab, AmcTabData> _data = {
    for (final t in AmcTab.values) t: AmcTabData(isar: context.read<ScheduledVisitBloc>().isar, tab: t),
  };
  late final AmcBookmarks _bookmarks = AmcBookmarks(
    userId: context.read<AuthBloc>().state.maybeWhen(
      authenticated: (_, __, u) => u?.uuid ?? u?.userName ?? '',
      orElse: () => '',
    ),
  );
  final _search = TextEditingController();
  AmcQuery _q = const AmcQuery();
  Timer? _debounce;
  String? _expanded;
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
  void didUpdateWidget(covariant FieldAmcPage oldWidget) {
    super.didUpdateWidget(oldWidget);
    // The same list opened again (Home card, bottom bar) with another tab:
    // show that tab and load fresh numbers.
    if (widget.initialTab == oldWidget.initialTab) return;
    final AmcTab? next = AmcTab.values.where((t) => t.name == widget.initialTab).firstOrNull;
    if (next == null) return;
    setState(() => _tab = next);
    unawaited(_bookmarks.load());
    _reloadAll();
  }

  @override
  void didPopNext() {
    // Back from a report screen: stages may have changed.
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

  void _reloadAll() {
    for (final d in _data.values) {
      unawaited(d.reload(_q));
    }
  }

  void _setQuery(AmcQuery q) {
    final reload = !q.sameSearch(_q);
    final resort = q.sort != _q.sort;
    setState(() => _q = q);
    if (reload) {
      _reloadAll();
    } else if (resort) {
      for (final d in _data.values) {
        d.resort(q.sort);
      }
    }
  }

  void _onSearch(String text) {
    _debounce?.cancel();
    _debounce = Timer(const Duration(milliseconds: 400), () => _setQuery(_q.copyWith(text: text)));
  }

  void _clearSearch() {
    _search.clear();
    _setQuery(AmcQuery(sort: _q.sort));
  }

  Future<void> _pickSort() => oneSheet(_pickSortNow);

  Future<void> _pickSortNow() async {
    final s = await showFieldSortSheet<AmcSort>(
      context,
      title: context.ui(InstallationsText.sortTitle),
      options: [
        FieldOption(AmcSort.dueSoonest, context.ui(AmcText.sortDueSoonest)),
        FieldOption(AmcSort.dueLatest, context.ui(AmcText.sortDueLatest)),
        FieldOption(AmcSort.name, context.ui(AmcText.sortName)),
        FieldOption(AmcSort.place, context.ui(AmcText.sortPlace)),
      ],
      current: _q.sort ?? AmcSort.dueSoonest,
      cancelLabel: context.ui(InstallationsText.cancel),
      applyLabel: context.ui(InstallationsText.apply),
    );
    if (s != null && mounted) _setQuery(_q.copyWith(sort: s));
  }

  /// District / Block options from the visits loaded in every tab (and the
  /// ones already picked), as boundary code -> name.
  Map<String, String> _places(bool block) {
    final out = <String, String>{};
    for (final d in _data.values) {
      for (final f in d.items) {
        final code = block ? f.blockCode : f.districtCode;
        final name = block ? f.block : f.district;
        if (code.isNotEmpty && name.isNotEmpty) out[code] = name;
      }
    }
    for (final c in block ? _q.blocks : _q.districts) {
      out.putIfAbsent(c, () => c.split('_').last);
    }
    return out;
  }

  /// Final prototype filter: District, Block (server boundary filters) and
  /// Due date (server date rules per tab).
  Future<void> _pickFilter() => oneSheet(_pickFilterNow);

  Future<void> _pickFilterNow() async {
    List<FieldOption<String>> opts(Map<String, String> m) {
      final l = m.entries.toList()..sort((a, b) => a.value.compareTo(b.value));
      return [for (final e in l) FieldOption(e.key, e.value)];
    }

    final f = await showFieldFilterSheet(
      context,
      categories: [
        FieldFilterCategory(key: 'district', label: context.ui(InstallationsText.fDistrict), options: opts(_places(false))),
        FieldFilterCategory(key: 'block', label: context.ui(InstallationsText.fBlock), options: opts(_places(true))),
        FieldFilterCategory(
          key: 'due',
          label: context.ui(AmcText.fDue),
          options: [
            FieldOption(AmcDue.delayed, context.ui(HomeText.delayed)),
            FieldOption(AmcDue.week, context.ui(AmcText.dueWeek)),
            FieldOption(AmcDue.month, context.ui(AmcText.dueMonth)),
          ],
        ),
      ],
      selected: {'district': _q.districts, 'block': _q.blocks, 'due': _q.due},
      strings: FieldFilterStrings(
        title: context.ui(AmcText.filterTitle),
        clearAll: context.ui(InstallationsText.filterClear),
        cancel: context.ui(InstallationsText.cancel),
        apply: context.ui(AmcText.filterApply),
        search: context.ui(InstallationsText.filterSearch),
        noMatches: context.ui(InstallationsText.filterNoMatch),
      ),
    );
    if (f == null || !mounted) return;
    _setQuery(_q.copyWith(districts: {...?f['district']}, blocks: {...?f['block']}, due: {...?f['due']}));
  }

  Future<void> _open(AmcFacts f, AmcStatus s) async {
    _opened = true;
    await openAmcVisit(context, f.visit, s);
  }

  Future<void> _resend(AmcFacts f) async {
    _opened = true;
    await resendAmcVisit(context, f.visit);
  }

  Future<void> _toggleBookmark(AmcFacts f) async {
    final r = await _bookmarks.toggle(f.visit);
    if (!mounted) return;
    if (r == BookmarkResult.added) {
      showFieldToast(context, title: context.ui(InstallationsText.bookmarkAdded), tone: FieldTone.success);
    } else if (r == BookmarkResult.removed) {
      showFieldToast(context, title: context.ui(InstallationsText.bookmarkRemoved));
    } else if (r == BookmarkResult.offline) {
      showFieldToast(context, title: context.ui(AmcText.bookmarkOnline), tone: FieldTone.warning);
    } else if (r == BookmarkResult.failed) {
      showFieldToast(context, title: context.ui(AmcText.bookmarkFailed), tone: FieldTone.error);
    }
  }

  String _countText(int n) => n == 1 ? context.ui(AmcText.countOne) : context.uiArgs(AmcText.count, {'n': n});

  Widget _pane(BuildContext context, AmcTab tab) {
    final d = _data[tab]!;
    final items = d.items;
    return FieldListPane(
      loading: d.loading && items.isEmpty,
      loadingMore: d.loadingMore,
      hasMore: d.hasMore,
      onLoadMore: () => d.loadMore(_q),
      onRefresh: () => d.reload(_q),
      countText: d.loading && items.isEmpty ? null : _countText(d.total ?? items.length),
      notice: d.fromCache ? FieldNotice(context.ui(InstallationsText.offline), tone: FieldTone.warning) : null,
      empty:
          d.failed
              ? FieldEmptyState(
                title: context.ui(AmcText.loadFailed),
                icon: FieldIcons.alertCircle,
                actionLabel: context.ui(InstallationsText.retry),
                onAction: () => d.reload(_q),
              )
              : _q.isEmpty
              ? FieldEmptyState(title: context.ui(AmcText.empty))
              : FieldEmptyState(
                title: context.ui(AmcText.noMatch),
                icon: FieldIcons.search,
                actionLabel: context.ui(_q.filterCount > 0 ? AmcText.clearAll : AmcText.clearSearch),
                onAction: _clearSearch,
              ),
      items: [for (final f in items) _card(f, d)],
    );
  }

  Widget _card(AmcFacts f, AmcTabData d) {
    final status = amcStatusOf(f.visit, started: d.started.contains(f.id));
    final key = '${d.tab.name}-${f.id}';
    return AmcCardView(
      key: ValueKey(key),
      facts: f,
      status: status,
      progress: d.progress[f.id] ?? 0,
      failedSend: d.failedSend.contains(f.id),
      expanded: _expanded == key,
      onToggle: () => setState(() => _expanded = _expanded == key ? null : key),
      bookmarked: _bookmarks.ids.contains(f.id),
      bookmarkBusy: _bookmarks.busy.contains(f.id),
      onBookmark: f.id.isEmpty ? null : () => _toggleBookmark(f),
      onOpen: () => _open(f, status),
      onResend: () => _resend(f),
    );
  }

  @override
  Widget build(BuildContext context) {
    return FieldMdmsGate(
      module: MdmsModule.amc,
      child: FieldTabbedListScreen<AmcTab>(
        header: FieldAppHeader(
          onMenu: () => openSideMenu(context),
          menuLabel: context.ui(ShellText.menu),
          languages: appLanguages(context),
          currentLanguage: currentLanguage(context),
          onLanguageChanged: (code) => switchLanguage(context, code),
          languageLabel: context.ui(ShellText.changeLanguage),
        ),
        title: context.ui(AmcText.title),
        onBack: context.router.canPop() ? () => context.router.maybePop() : null,
        backLabel: context.ui(ShellText.back),
        search: FieldSearchBar(
          controller: _search,
          onChanged: _onSearch,
          onSubmitted: (t) {
            _debounce?.cancel();
            _setQuery(_q.copyWith(text: t));
          },
          placeholder: context.ui(AmcText.search),
          clearLabel: context.ui(AmcText.clearSearch),
        ),
        tools: [
          FieldIconButton(
            icon: FieldIcons.arrowUpDown,
            label: context.ui(InstallationsText.sort),
            variant: FieldIconButtonVariant.secondary,
            size: FieldIconButtonSize.sm,
            compactHitArea: true,
            active: _q.sort != null,
            onPressed: _pickSort,
          ),
          FieldIconButton(
            icon: FieldIcons.filter,
            label: context.ui(InstallationsText.filter),
            variant: FieldIconButtonVariant.secondary,
            size: FieldIconButtonSize.sm,
            compactHitArea: true,
            badge: _q.filterCount,
            onPressed: _pickFilter,
          ),
        ],
        tabs: [
          for (final t in AmcTab.values) FieldTabItem(value: t, label: context.ui(amcTabLabel(t)), count: _data[t]!.total),
        ],
        value: _tab,
        onTabChanged: (t) => setState(() => _tab = t),
        paneBuilder: _pane,
        bottomNav: appBottomNav(context, AppNavTab.amc),
      ),
    );
  }
}
