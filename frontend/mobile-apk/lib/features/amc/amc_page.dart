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
import '../shell/bottom_nav.dart';
import '../shell/field_mdms_gate.dart';
import '../shell/side_menu.dart';
import 'amc_actions.dart';
import 'amc_bookmarks.dart';
import 'amc_data.dart';
import 'amc_item.dart';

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

class _FieldAmcPageState extends State<FieldAmcPage> with AutoRouteAwareStateMixin<FieldAmcPage> {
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
    final changed = q.text.trim() != _q.text.trim() || q.oldest != _q.oldest;
    setState(() => _q = q);
    if (changed) _reloadAll();
  }

  void _onSearch(String text) {
    _debounce?.cancel();
    _debounce = Timer(const Duration(milliseconds: 400), () => _setQuery(_q.copyWith(text: text)));
  }

  void _clearSearch() {
    _search.clear();
    _setQuery(_q.copyWith(text: ''));
  }

  Future<void> _pickSort() async {
    final s = await showFieldSortSheet<bool>(
      context,
      title: context.ui(InstallationsText.sortTitle),
      options: [
        FieldOption(false, context.ui(InstallationsText.sortNewest)),
        FieldOption(true, context.ui(InstallationsText.sortOldest)),
      ],
      current: _q.oldest,
      cancelLabel: context.ui(InstallationsText.cancel),
      applyLabel: context.ui(InstallationsText.apply),
    );
    if (s != null && mounted) _setQuery(_q.copyWith(oldest: s));
  }

  Future<void> _open(AmcFacts f, AmcStatus s) async {
    _opened = true;
    await openAmcVisit(context, f.visit, s);
  }

  Future<void> _submit(AmcFacts f) async {
    _opened = true;
    await submitAmcVisit(context, f.visit);
  }

  Future<void> _resend(AmcFacts f) async {
    _opened = true;
    await resendAmcVisit(context, f.visit);
  }

  Future<void> _toggleBookmark(AmcFacts f) async {
    final r = await _bookmarks.toggle(f.visit);
    if (!mounted) return;
    if (r == BookmarkResult.offline) {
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
                actionLabel: context.ui(AmcText.clearSearch),
                onAction: _clearSearch,
              ),
      items: [for (final f in items) _card(f, d)],
    );
  }

  Widget _card(AmcFacts f, AmcTabData d) {
    final status = amcStatusOf(f.visit, started: d.started.contains(f.id));
    final (chip, tone) = amcChipOf(status);
    final key = '${d.tab.name}-${f.id}';
    String t(UiText x) => context.ui(x);
    FieldButton primary(UiText label, VoidCallback? on) =>
        FieldButton(label: t(label), onPressed: on, fullWidth: true);
    final actions = switch (status) {
      AmcStatus.fresh => [primary(AmcText.startReport, () => _open(f, status))],
      AmcStatus.inProgress => [
        FieldButton.secondary(label: t(AmcText.continueReport), onPressed: () => _open(f, status), fullWidth: true),
        // Old rule: Submit needs no failed send waiting; a failed send can
        // now be sent again from the card.
        d.failedSend.contains(f.id)
            ? primary(AmcText.sendAgain, () => _resend(f))
            : primary(AmcText.submit, () => _submit(f)),
      ],
      AmcStatus.pendingCode => [primary(AmcText.enterCode, () => _open(f, status))],
      AmcStatus.rejected => [primary(InstallationsText.fixAndResubmit, () => _open(f, status))],
      AmcStatus.pending || AmcStatus.approved => [primary(AmcText.view, () => _open(f, status))],
    };
    final dateLabel = switch (status) {
      AmcStatus.rejected => AmcText.rejectedDate,
      AmcStatus.approved => AmcText.approvedDate,
      _ => AmcText.amcDate,
    };
    final date = f.date;
    return FieldInstallationCard(
      key: ValueKey(key),
      title: f.name,
      place: f.place,
      statusLabel: t(chip),
      statusTone: tone,
      expanded: _expanded == key,
      onToggle: () => setState(() => _expanded = _expanded == key ? null : key),
      expandLabel: t(InstallationsText.expand),
      collapseLabel: t(InstallationsText.collapse),
      bookmarked: _bookmarks.ids.contains(f.id),
      bookmarkBusy: _bookmarks.busy.contains(f.id),
      onBookmark: f.id.isEmpty ? null : () => _toggleBookmark(f),
      bookmarkLabel: t(AmcText.bookmark),
      removeBookmarkLabel: t(AmcText.removeBookmark),
      details: [
        (t(AmcText.amcNumber), f.amcNumber),
        if (date != null) (t(dateLabel), fieldDateText(date)),
        if (f.state.isNotEmpty) (t(InstallationsText.state), f.state),
      ],
      actions: actions,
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
          placeholder: context.ui(InstallationsText.search),
          clearLabel: context.ui(AmcText.clearSearch),
        ),
        tools: [
          FieldIconButton(
            icon: FieldIcons.arrowUpDown,
            label: context.ui(InstallationsText.sort),
            variant: FieldIconButtonVariant.secondary,
            size: FieldIconButtonSize.sm,
            compactHitArea: true,
            active: _q.oldest,
            onPressed: _pickSort,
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
