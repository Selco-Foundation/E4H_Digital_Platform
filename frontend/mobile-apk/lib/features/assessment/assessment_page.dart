import 'dart:async';

import 'package:field_ui/field_ui.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../blocs/activity_facility/activity_facility.dart';
import '../../blocs/assessment_queue/assessment_queue.dart';
import '../../blocs/auth/authbloc.dart';
import '../../data/nosql/cache_assessment_draft.dart';
import '../../data/network_manager.dart';
import '../../model/assessment/assessment_form.dart';
import '../../model/assessment/assessment_form_type.dart';
import '../../model/assessment/assessment_mode.dart';
import '../../model/assessment/assessment_queue.dart';
import '../../model/response/responsemodel.dart';
import '../../repositories/assessment_bookmark_repo.dart';
import '../../repositories/assessment_draft_repo.dart';
import '../../repositories/assessment_form_repo.dart';
import '../../repositories/assessment_queue_cache_repo.dart';
import '../../repositories/assessment_queue_repo.dart';
import '../../router/app_router.dart';
import '../../utils/envConfig.dart';
import '../../utils/extensions.dart';
import '../../utils/role_login_resolver.dart';
import '../../utils/utils.dart';
import '../i18n/assessment_text.dart';
import '../i18n/installations_text.dart';
import '../i18n/shell_text.dart';
import '../i18n/ui_text.dart';
import '../shell/app_languages.dart';
import '../shell/one_sheet.dart';
import '../shell/bottom_nav.dart';
import '../shell/side_menu.dart';
import '../report/form_step_page.dart';
import '../shell/user_modules.dart';
import 'assessment_drafts.dart';
import 'assessment_form_store.dart';

/// The list's tabs: one per role's queue, then the drafts on the phone.
enum AssessmentTab { remote, onSite, drafts }

AssessmentMode? _modeOf(AssessmentTab t) => switch (t) {
  AssessmentTab.remote => AssessmentMode.remote,
  AssessmentTab.onSite => AssessmentMode.onSite,
  AssessmentTab.drafts => null,
};

AssessmentPhase assessmentPhaseOf(AssessmentMode m) =>
    m == AssessmentMode.remote ? AssessmentPhase.PHONE : AssessmentPhase.FIELD;

/// The old status label for a facility in [mode] (phone status for remote,
/// field status for on-site), with a chip tone.
(UiText?, String?, FieldChipTone) assessmentStatusOf(AssessmentQueueFacility f, AssessmentMode mode) {
  final raw = (mode == AssessmentMode.remote ? f.phoneStatus : f.fieldStatus)?.trim();
  if (raw == null || raw.isEmpty) return (AssessmentText.statusNew, null, FieldChipTone.neutral);
  return switch (ASSESSMENT_STATUS.fromCode(raw)) {
    ASSESSMENT_STATUS.PENDING => (AssessmentText.statusScheduled, null, FieldChipTone.neutral),
    ASSESSMENT_STATUS.PENDING_NO_ANSWER => (AssessmentText.statusNoAnswer, null, FieldChipTone.warning),
    ASSESSMENT_STATUS.PENDING_WRONG_NUMBER => (AssessmentText.statusWrongNumber, null, FieldChipTone.warning),
    ASSESSMENT_STATUS.QUALIFIED => (AssessmentText.statusQualified, null, FieldChipTone.success),
    ASSESSMENT_STATUS.NOT_QUALIFIED => (AssessmentText.statusNotQualified, null, FieldChipTone.failed),
    null => (null, raw, FieldChipTone.neutral),
  };
}

/// New Assessment list (S1/S2): the old work home, its two facility lists
/// (remote for ENUMERATOR, on-site for FIELD_POC) and Drafts as tabs, with
/// search, sort, bookmarks and "Couldn't reach" for remote. Each queue tab
/// uses the old queue bloc (paging, offline cache, drafted facilities left
/// out). Start opens the assessment form; Drafts sends saved drafts.
@RoutePage(name: 'FieldAssessmentRoute')
class FieldAssessmentPage extends StatefulWidget {
  const FieldAssessmentPage({super.key, @QueryParam('tab') this.initialTab});

  /// [AssessmentTab] name: "remote", "onSite" or "drafts".
  final String? initialTab;

  @override
  State<FieldAssessmentPage> createState() => _FieldAssessmentPageState();
}

class _FieldAssessmentPageState extends State<FieldAssessmentPage>
    with AutoRouteAwareStateMixin<FieldAssessmentPage>, OneSheetAtATime<FieldAssessmentPage> {
  late final String _assessorId = context.read<AuthBloc>().state.maybeWhen(
    authenticated: (_, __, u) => u?.uuid ?? u?.userName ?? '',
    orElse: () => '',
  );
  late final Set<String?> _roles = context.read<AuthBloc>().state.maybeWhen(
    authenticated: (_, __, u) => u?.roles.map((r) => r.code).toSet() ?? const <String?>{},
    orElse: () => const <String?>{},
  );
  late final List<AssessmentMode> _modes = [
    if (_roles.contains(assessorRoleCode)) AssessmentMode.remote,
    if (_roles.contains(fieldPocRoleCode)) AssessmentMode.onSite,
  ];
  late final List<AssessmentTab> _tabs = [
    for (final m in _modes) m == AssessmentMode.remote ? AssessmentTab.remote : AssessmentTab.onSite,
    if (_modes.isNotEmpty) AssessmentTab.drafts,
  ];
  late AssessmentTab? _tab = _tabs.isEmpty
      ? null
      : _tabs.firstWhere((t) => t.name == widget.initialTab, orElse: () => _tabs.first);
  List<CacheAssessmentDraft> _draftList = const [];
  bool _draftsLoading = true;
  bool _draftsFailed = false;
  bool _sendingDrafts = false;
  late final _isar = context.read<ActivityFacilityBloc>().isar;
  late final AssessmentDraftRepository _drafts = AssessmentDraftRepository(_isar);
  final _form = AssessmentFormRepository();
  final Map<AssessmentMode, AssessmentQueueBloc> _blocs = {};
  final Map<AssessmentMode, AssessmentBookmarkRepository> _bookmarkRepos = {};
  final Map<AssessmentMode, Set<String>> _bookmarks = {};
  final Set<String> _bookmarkBusy = {};
  final Set<String> _updating = {};
  final List<StreamSubscription<AssessmentQueueState>> _subs = [];
  final _search = TextEditingController();
  String _text = '';
  bool _oldest = false;
  Timer? _debounce;
  String? _expanded;
  bool _opened = false;

  String get _sort => _oldest ? 'ASC' : 'DESC';

  @override
  void initState() {
    super.initState();
    for (final m in _modes) {
      final bloc = AssessmentQueueBloc(
        repository: AssessmentQueueRepository(assessorId: _assessorId, cache: IsarAssessmentQueueCache(_isar)),
        draftRepository: _drafts,
        assessmentMode: m,
        assessorId: _assessorId,
        bookmarkRepository: _bookmarkRepo(m),
      );
      _blocs[m] = bloc;
      _subs.add(bloc.stream.listen((_) => _changed()));
    }
    WidgetsBinding.instance.addPostFrameCallback((_) => _reloadAll());
  }

  AssessmentBookmarkRepository _bookmarkRepo(AssessmentMode m) => _bookmarkRepos.putIfAbsent(
    m,
    () => AssessmentBookmarkRepository(
      tenantId: envConfig.variables.tenantId,
      assessorId: _assessorId,
      phase: assessmentPhaseOf(m),
    ),
  );

  @override
  void didUpdateWidget(covariant FieldAssessmentPage oldWidget) {
    super.didUpdateWidget(oldWidget);
    // The same list opened again (Home card, bottom bar) with another tab:
    // show that tab and load fresh numbers.
    if (widget.initialTab == oldWidget.initialTab) return;
    final AssessmentTab? next = _tabs.where((t) => t.name == widget.initialTab).firstOrNull;
    if (next == null) return;
    setState(() => _tab = next);
    _reloadAll();
  }

  @override
  void didPopNext() {
    // Back from an assessment or Drafts: the queue and drafts may have changed.
    if (!_opened) return;
    _opened = false;
    _reloadAll();
  }

  @override
  void dispose() {
    _debounce?.cancel();
    _search.dispose();
    for (final s in _subs) {
      s.cancel();
    }
    for (final b in _blocs.values) {
      b.close();
    }
    super.dispose();
  }

  void _changed() {
    if (mounted) setState(() {});
  }

  void _reloadAll() {
    for (final b in _blocs.values) {
      b.add(AssessmentQueueRefresh(query: _text, sortOrder: _sort));
    }
    unawaited(_loadSideData());
  }

  Future<void> _loadSideData() async {
    for (final m in _modes) {
      try {
        _bookmarks[m] = await _bookmarkRepo(m).ids();
      } catch (_) {}
    }
    try {
      _draftList = await loadAssessmentDrafts(
        _drafts,
        assessorId: _assessorId,
        phases: {for (final m in _modes) assessmentPhaseOf(m)},
      );
      _draftsFailed = false;
    } catch (_) {
      _draftsFailed = true;
    }
    _draftsLoading = false;
    _changed();
  }

  void _setQuery({String? text, bool? oldest}) {
    final t = (text ?? _text).trim();
    final o = oldest ?? _oldest;
    if (t == _text && o == _oldest) return;
    setState(() {
      _text = t;
      _oldest = o;
    });
    _reloadAll();
  }

  void _onSearch(String text) {
    _debounce?.cancel();
    _debounce = Timer(const Duration(milliseconds: 300), () => _setQuery(text: text));
  }

  void _clearSearch() {
    _search.clear();
    _setQuery(text: '');
  }

  Future<void> _pickSort() => oneSheet(_pickSortNow);

  Future<void> _pickSortNow() async {
    final s = await showFieldSortSheet<bool>(
      context,
      title: context.ui(InstallationsText.sortTitle),
      options: [
        FieldOption(false, context.ui(InstallationsText.sortNewest)),
        FieldOption(true, context.ui(InstallationsText.sortOldest)),
      ],
      current: _oldest,
      cancelLabel: context.ui(InstallationsText.cancel),
      applyLabel: context.ui(InstallationsText.apply),
    );
    if (s != null && mounted) _setQuery(oldest: s);
  }

  UserRequest? get _user => context.read<AuthBloc>().state.maybeWhen(
    authenticated: (_, __, u) => u,
    orElse: () => null,
  );

  /// Opens the assessment form; a facility with a draft saved on the phone
  /// opens it as saved (read-only, Submit sends it).
  Future<void> _start(AssessmentQueueFacility f, AssessmentMode m) async {
    try {
      final draft = await _drafts.find(
        tenantId: envConfig.variables.tenantId,
        assessorId: _assessorId,
        planFacilityId: f.planFacilityId ?? '',
        phase: assessmentPhaseOf(m),
      );
      if (!mounted) return;
      await _openForm(
        f,
        m,
        draftRequest: draft == null ? null : _drafts.requestOf(draft),
        draftDefaults: draft == null ? null : _drafts.facilityDefaultsOf(draft),
      );
    } catch (_) {
      if (mounted) showFieldToast(context, title: context.ui(AssessmentText.draftLoadFailed), tone: FieldTone.error);
    }
  }

  Future<void> _openDraft(CacheAssessmentDraft d) async {
    try {
      final request = _drafts.requestOf(d);
      final mode = request.assessmentPhase == AssessmentPhase.PHONE ? AssessmentMode.remote : AssessmentMode.onSite;
      await _openForm(
        assessmentDraftFacility(d, request),
        mode,
        draftRequest: request,
        draftDefaults: _drafts.facilityDefaultsOf(d),
      );
    } catch (_) {
      if (mounted) showFieldToast(context, title: context.ui(AssessmentText.draftLoadFailed), tone: FieldTone.error);
    }
  }

  Future<void> _openForm(
    AssessmentQueueFacility f,
    AssessmentMode m, {
    AssessmentSubmissionRequest? draftRequest,
    Map<String, dynamic>? draftDefaults,
  }) async {
    _opened = true;
    final name = (f.facilityName ?? '').trim();
    final sent = await context.router.push<Object?>(
      FieldFormStepRoute(
        form: FormStepRef(
          schemaName: 'Assessment:${f.planFacilityId ?? ''}',
          title: name.isEmpty ? context.ui(AssessmentText.title) : name,
        ),
        activityFacilityId: f.planFacilityId ?? '',
        userType: USER_TYPES.ASSESSOR.name,
        backend: AssessmentFormBackend(
          drafts: _drafts,
          facility: f,
          mode: m,
          user: _user,
          draftRequest: draftRequest,
          draftFacilityDefaults: draftDefaults,
        ),
        navTab: null,
      ),
    );
    if (sent == true && mounted) {
      await context.router.push(FieldAssessmentSentRoute(facilityName: name));
    }
  }

  /// Old Drafts "Sync": sends every pending draft.
  Future<void> _sendDrafts() async {
    if (_sendingDrafts) return;
    setState(() => _sendingDrafts = true);
    final failed = await sendAssessmentDrafts(_drafts, _form, _draftList);
    if (!mounted) return;
    setState(() => _sendingDrafts = false);
    showFieldToast(
      context,
      title: context.ui(failed == 0 ? AssessmentText.draftsSent : AssessmentText.draftsPartly),
      tone: failed == 0 ? FieldTone.success : FieldTone.warning,
    );
    _reloadAll();
  }

  /// Old "Couldn't reach": No answer / Wrong number, then Update status.
  Future<void> _couldNotReach(AssessmentQueueFacility f) => oneSheet(() => _couldNotReachNow(f));

  Future<void> _couldNotReachNow(AssessmentQueueFacility f) async {
    final id = f.planFacilityId?.trim() ?? '';
    final reason = await showFieldSortSheet<AssessmentUnableToContactReason?>(
      context,
      title: context.ui(AssessmentText.couldNotReach),
      options: [
        FieldOption(AssessmentUnableToContactReason.NO_ANSWER, context.ui(AssessmentText.noAnswer)),
        FieldOption(AssessmentUnableToContactReason.WRONG_NUMBER, context.ui(AssessmentText.wrongNumber)),
      ],
      current: null,
      cancelLabel: context.ui(InstallationsText.cancel),
      applyLabel: context.ui(AssessmentText.updateStatus),
    );
    if (reason == null || !mounted) return;
    if (id.isEmpty) {
      showFieldToast(context, title: context.ui(AssessmentText.statusUpdateFailed), tone: FieldTone.error);
      return;
    }
    setState(() => _updating.add(id));
    try {
      await _form.markPhoneUnableToContact(planFacilityId: id, reason: reason);
      if (!mounted) return;
      showFieldToast(context, title: context.ui(AssessmentText.statusUpdated), tone: FieldTone.success);
      _blocs[AssessmentMode.remote]?.add(AssessmentQueueRefresh(query: _text, sortOrder: _sort));
    } catch (_) {
      if (mounted) showFieldToast(context, title: context.ui(AssessmentText.statusUpdateFailed), tone: FieldTone.error);
    } finally {
      if (mounted) setState(() => _updating.remove(id));
    }
  }

  Future<void> _toggleBookmark(AssessmentQueueFacility f, AssessmentMode m) async {
    final id = f.planFacilityId?.trim() ?? '';
    final key = '${m.name}-$id';
    if (id.isEmpty || _bookmarkBusy.contains(key)) return;
    setState(() => _bookmarkBusy.add(key));
    final repo = _bookmarkRepo(m);
    try {
      if (_bookmarks[m]?.contains(id) ?? false) {
        await repo.remove(id);
      } else {
        await NetworkService().ensureOnlineOrThrow();
        await repo.save(f);
      }
      _bookmarks[m] = await repo.ids();
    } on NetworkException {
      if (mounted) showFieldToast(context, title: context.ui(AssessmentText.bookmarkOnline), tone: FieldTone.warning);
    } catch (_) {
      if (mounted) showFieldToast(context, title: context.ui(AssessmentText.bookmarkFailed), tone: FieldTone.error);
    } finally {
      if (mounted) setState(() => _bookmarkBusy.remove(key));
    }
  }

  String _countText(int n) =>
      n == 1 ? context.ui(AssessmentText.countOne) : context.uiArgs(AssessmentText.count, {'n': n});

  int? _total(AssessmentMode m) => switch (_blocs[m]!.state) {
    final AssessmentQueueLoaded s => s.total,
    _ => null,
  };

  Widget _pane(BuildContext context, AssessmentTab tab) {
    final m = _modeOf(tab);
    if (m == null) return _draftsPane();
    final bloc = _blocs[m]!;
    final state = bloc.state;
    final loaded = state is AssessmentQueueLoaded ? state : null;
    final items = loaded?.facilities ?? const <AssessmentQueueFacility>[];
    void retry() => bloc.add(AssessmentQueueRefresh(query: _text, sortOrder: _sort));
    return FieldListPane(
      loading: loaded == null && state is! AssessmentQueueFailure,
      loadingMore: loaded?.isLoadingMore ?? false,
      // A failed next page stops paging; pull down to try again.
      hasMore: (loaded?.hasMore ?? false) && loaded?.loadMoreError == null,
      onLoadMore: () => bloc.add(AssessmentQueueLoadMore(query: _text, sortOrder: _sort)),
      onRefresh: () async {
        retry();
        await _loadSideData();
      },
      countText: loaded == null ? null : _countText(loaded.total),
      notice:
          loaded?.loadMoreError != null
              ? FieldNotice(context.ui(AssessmentText.loadMoreFailed), tone: FieldTone.warning)
              : null,
      empty:
          state is AssessmentQueueFailure
              ? FieldEmptyState(
                title: context.ui(AssessmentText.loadFailed),
                icon: FieldIcons.alertCircle,
                actionLabel: context.ui(InstallationsText.retry),
                onAction: retry,
              )
              : _text.isEmpty
              ? FieldEmptyState(title: context.ui(AssessmentText.empty))
              : FieldEmptyState(
                title: context.ui(AssessmentText.noMatch),
                icon: FieldIcons.search,
                actionLabel: context.ui(AssessmentText.clearSearch),
                onAction: _clearSearch,
              ),
      items: [for (final f in items) _card(f, m)],
    );
  }

  Widget _draftsPane() {
    final items = _draftList;
    final pending = items.where((d) => d.status == AssessmentDraftStatus.pending).length;
    return FieldListPane(
      loading: _draftsLoading && items.isEmpty,
      loadingMore: false,
      hasMore: false,
      onLoadMore: () {},
      onRefresh: _loadSideData,
      countText: _draftsLoading ? null : _countText(items.length),
      notice: pending == 0
          ? null
          : FieldButton.secondary(
            label: context.ui(_sendingDrafts ? AssessmentText.draftsSending : AssessmentText.sendDrafts),
            processing: _sendingDrafts,
            fullWidth: true,
            onPressed: _sendingDrafts ? null : _sendDrafts,
          ),
      empty: _draftsFailed
          ? FieldEmptyState(
            title: context.ui(AssessmentText.draftLoadFailed),
            icon: FieldIcons.alertCircle,
            actionLabel: context.ui(InstallationsText.retry),
            onAction: _loadSideData,
          )
          : FieldEmptyState(title: context.ui(AssessmentText.draftsEmpty)),
      items: [for (final d in items) _draftCard(d)],
    );
  }

  Widget _draftCard(CacheAssessmentDraft d) {
    String t(UiText x) => context.ui(x);
    String v(String? s) => s == null || s.trim().isEmpty ? '—' : s.trim();
    final key = 'draft-${d.draftKey}';
    final blocked = d.status == AssessmentDraftStatus.blocked;
    final remote = d.phase == AssessmentPhase.PHONE.name;
    final reason = d.lastError?.trim() ?? '';
    return FieldInstallationCard(
      key: ValueKey(key),
      title: v(d.facilityName),
      place: [d.district, d.block].where((e) => (e ?? '').trim().isNotEmpty).map((e) => e!.trim()).join(', '),
      statusLabel: t(blocked ? AssessmentText.draftBlocked : AssessmentText.draftPending),
      statusTone: blocked ? FieldChipTone.failed : FieldChipTone.warning,
      expanded: _expanded == key,
      onToggle: () => setState(() => _expanded = _expanded == key ? null : key),
      expandLabel: t(InstallationsText.expand),
      collapseLabel: t(InstallationsText.collapse),
      details: [
        (t(AssessmentText.kind), t(remote ? AssessmentText.kindRemote : AssessmentText.kindOnSite)),
        (t(AssessmentText.facilityType), v(d.facilityType)),
        (t(AssessmentText.state), v(d.state)),
        if (reason.isNotEmpty) (t(AssessmentText.failureReason), context.translate(reason)),
      ],
      actions: [FieldButton(label: t(AssessmentText.openDraft), onPressed: () => _openDraft(d), fullWidth: true)],
    );
  }

  Widget _card(AssessmentQueueFacility f, AssessmentMode m) {
    String t(UiText x) => context.ui(x);
    String v(String? s) => s == null || s.trim().isEmpty ? '—' : s.trim();
    final id = f.planFacilityId?.trim() ?? '';
    final key = '${m.name}-${id.isEmpty ? f.hashCode : id}';
    final (label, raw, tone) = assessmentStatusOf(f, m);
    final busy = _updating.contains(id);
    return FieldInstallationCard(
      key: ValueKey(key),
      title: v(f.facilityName),
      place: [f.district, f.block].where((e) => (e ?? '').trim().isNotEmpty).map((e) => e!.trim()).join(', '),
      statusLabel: label == null ? raw! : t(label),
      statusTone: tone,
      expanded: _expanded == key,
      onToggle: () => setState(() => _expanded = _expanded == key ? null : key),
      expandLabel: t(InstallationsText.expand),
      collapseLabel: t(InstallationsText.collapse),
      bookmarked: _bookmarks[m]?.contains(id) ?? false,
      bookmarkBusy: _bookmarkBusy.contains('${m.name}-$id'),
      onBookmark: id.isEmpty ? null : () => _toggleBookmark(f, m),
      bookmarkLabel: t(AssessmentText.bookmark),
      removeBookmarkLabel: t(AssessmentText.removeBookmark),
      details: [
        (t(AssessmentText.state), v(f.state)),
        (t(AssessmentText.district), v(f.district)),
        (t(AssessmentText.block), v(f.block)),
      ],
      actions: [
        if (m == AssessmentMode.remote)
          FieldButton.secondary(
            label: t(AssessmentText.couldNotReach),
            onPressed: busy ? null : () => _couldNotReach(f),
            processing: busy,
            fullWidth: true,
          ),
        FieldButton(label: t(AssessmentText.start), onPressed: busy ? null : () => _start(f, m), fullWidth: true),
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
    // Assessment-only users have no Home, Installations or AMC tab.
    final nav = UserModules.of(context).assessmentOnly ? null : appBottomNav(context, null);
    final tab = _tab;
    if (tab == null) {
      return FieldPageScaffold(
        header: header,
        bottomNav: nav,
        body: FieldEmptyState(title: context.ui(AssessmentText.noRole)),
      );
    }
    return FieldTabbedListScreen<AssessmentTab>(
      header: header,
      title: context.ui(AssessmentText.title),
      onBack: context.router.canPop() ? () => context.router.maybePop() : null,
      backLabel: context.ui(ShellText.back),
      search: FieldSearchBar(
        controller: _search,
        onChanged: _onSearch,
        onSubmitted: (t) {
          _debounce?.cancel();
          _setQuery(text: t);
        },
        placeholder: context.ui(InstallationsText.search),
        clearLabel: context.ui(AssessmentText.clearSearch),
      ),
      tools: [
        FieldIconButton(
          icon: FieldIcons.arrowUpDown,
          label: context.ui(InstallationsText.sort),
          variant: FieldIconButtonVariant.secondary,
          size: FieldIconButtonSize.sm,
          compactHitArea: true,
          active: _oldest,
          onPressed: _pickSort,
        ),
      ],
      tabs: [
        for (final t in _tabs)
          FieldTabItem(
            value: t,
            label: context.ui(switch (t) {
              AssessmentTab.remote => AssessmentText.tabRemote,
              AssessmentTab.onSite => AssessmentText.tabOnSite,
              AssessmentTab.drafts => AssessmentText.drafts,
            }),
            count: _modeOf(t) == null ? (_draftsLoading ? null : _draftList.length) : _total(_modeOf(t)!),
          ),
      ],
      value: tab,
      onTabChanged: (t) => setState(() => _tab = t),
      paneBuilder: _pane,
      bottomNav: nav,
    );
  }
}
