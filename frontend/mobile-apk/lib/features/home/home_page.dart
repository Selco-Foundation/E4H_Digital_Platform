import 'dart:async';

import 'package:field_ui/field_ui.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../amc/amc_bookmarks.dart';

import '../../blocs/auth/authbloc.dart';

import '../../blocs/activity_facility/activity_facility.dart';
import '../../blocs/app_init/app_init.dart';
import '../../blocs/asset_submission/asset_submission.dart';
import '../../blocs/cache_sync_record/cache_sync_record.dart';
import '../../blocs/user_type/user_type.dart';
import '../report/send_progress_page.dart';
import '../../router/app_router.dart';
import '../../utils/extensions.dart';
import '../../utils/sync_popup_guard.dart';
import '../../utils/utils.dart';
import '../shell/field_mdms_gate.dart';
import '../i18n/amc_text.dart';
import '../i18n/shell_text.dart';
import '../installations/installation_item.dart';
import '../installations/installations_page.dart';
import '../i18n/ui_text.dart';
import '../shell/app_languages.dart';
import '../shell/bottom_nav.dart';
import '../shell/side_menu.dart';
import '../shell/user_modules.dart';
import '../../model/activity_facility_workflow/activity_facility_workflow.dart';
import '../i18n/report_text.dart';
import '../installations/installation_actions.dart';
import '../../blocs/scheduled_visit/scheduled_visit.dart';
import '../../model/scheduled_visit/scheduled_visit.dart';
import '../../repositories/scheduled_visit_repo.dart';
import '../amc/amc_actions.dart';
import '../amc/amc_data.dart';
import '../amc/amc_item.dart';
import 'home_counts.dart';
import 'resume_store.dart';
import 'home_summary.dart';

/// Home's Projects row; off until the projects list exists.
const kShowProjectsRow = false;

enum _HomeTab { installation, amc }

/// New Home. Installation numbers are live; AMC rows fill in at P14.
/// Installation rows open the new list on their tab; AMC opens the old
/// screens until P14.
@RoutePage(name: 'FieldHomeRoute')
class FieldHomePage extends StatefulWidget {
  const FieldHomePage({super.key});

  @override
  State<FieldHomePage> createState() => _FieldHomePageState();
}

class _FieldHomePageState extends State<FieldHomePage>
    with AutoRouteAwareStateMixin<FieldHomePage> {
  late final UserModules _modules = UserModules.of(context);
  late _HomeTab _tab =
      _modules.installation != null ? _HomeTab.installation : _HomeTab.amc;
  InstallationCounts? _counts;
  AmcSummary? _amc;

  /// New AMC report and Delayed rows: each list's own count. The summary's
  /// SCHEDULED count also holds visits past due (listed under Delayed), and
  /// its `delayed` also counts visits already sent or rejected.
  int? _amcAssigned;
  int? _amcDelayed;

  /// AMC visits bookmarked on this phone (Home "Bookmarked" row on AMC).
  int? _amcBookmarks;

  /// "Continue where you left": the report left halfway, if it can still be
  /// continued.
  ResumeEntry? _resume;
  ActivityFacilityWorkflow? _resumeWf;

  /// AMC visit left midway (final prototype: the AMC tab's own card).
  ResumeEntry? _amcResume;
  ScheduledVisit? _amcResumeVisit;
  bool _routeActive = false;
  bool _popupShown = false;
  Route<void>? _syncRoute;

  USER_TYPES get _installType =>
      _modules.installation ?? USER_TYPES.FIELD_STAFF;

  @override
  void initState() {
    super.initState();
    // Home is built once per login: ask the summary APIs again for this user.
    resetSummaryRefusals();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      _selectUserType();
      unawaited(_refresh());
    });
  }

  @override
  void didPush() => _onVisible();

  @override
  void didPopNext() => _onVisible();

  @override
  void didPushNext() => _routeActive = false;

  @override
  void didPop() => _routeActive = false;

  void _onVisible() {
    _routeActive = true;
    _selectUserType();
    unawaited(_refresh());
  }

  /// Old screens read the user type; keep it in step with the open tab.
  void _selectUserType() {
    if (!mounted) return;
    final type = _tab == _HomeTab.amc ? USER_TYPES.AMC : _installType;
    context.read<UserTypeBloc>().add(
      UserTypeEvent.typeSelected(type.name.toLowerCase()),
    );
  }

  /// The refresh running now. Opening Home asks twice (first frame and the
  /// route's didPush); the second joins the first instead of calling every
  /// count API again.
  Future<void>? _refreshing;

  Future<void> _refresh() {
    return _refreshing ??= _refreshNow().whenComplete(() => _refreshing = null);
  }

  Future<void> _refreshNow() async {
    if (!mounted) return;
    if (_modules.amc) unawaited(_refreshAmc());
    if (_modules.installation == null) return;
    context.read<CacheSyncRecordBloc>().add(
      CacheSyncRecordEvent.fetch(_installType.name),
    );
    final marks = installationBookmarksFor(context, _installType);
    final counts = await fetchInstallationCounts(
      context.read<ActivityFacilityBloc>().isar,
      _installType,
      bookmarks: marks.repo.count,
    );
    marks.dispose();
    if (mounted) setState(() => _counts = counts);
    await _loadResume();
  }

  Future<void> _loadResume() async {
    if (!mounted) return;
    final isar = context.read<ActivityFacilityBloc>().isar;
    final type = _installType.name;
    final store = ResumeStore();
    final e = await store.load(type);
    ActivityFacilityWorkflow? wf;
    if (e != null) {
      wf = await resumableWorkflow(isar, e, type, statusesFor(InstallationTab.assigned, _installType));
      // Sent, approved or gone from the phone: nothing to continue.
      if (wf == null) await store.clear(type, e.activityFacilityId);
    }
    if (!mounted) return;
    setState(() {
      _resume = wf == null ? null : e;
      _resumeWf = wf;
    });
  }

  Future<void> _continue() async {
    final wf = _resumeWf;
    if (wf == null) return;
    await openInstallation(context, wf, InstallationStatus.inProgress, _installType);
  }

  Widget? _resumeCard() {
    if (_tab == _HomeTab.amc) return _amcResumeCard();
    final e = _resume;
    if (e == null || _resumeWf == null || _modules.installation == null) return null;
    return FieldResumeCard(
      title: context.ui(HomeText.resumeTitle),
      subtitle: context.uiArgs(HomeText.resumeBody, {'name': e.name}),
      step: e.done,
      total: e.total,
      stepCaption: context.uiArgs(HomeText.resumeStep, {'n': (e.done + 1).clamp(1, e.total), 'total': e.total}),
      continueLabel: context.ui(ReportText.continueText),
      onContinue: _continue,
    );
  }

  /// AMC numbers from asset-amc/v1/visit/_summary; offline they show a dash.
  Future<void> _refreshAmc() async {
    unawaited(_loadAmcResume());
    unawaited(_loadAmcBookmarks());
    try {
      final amc = await fetchAmcSummary();
      if (mounted) setState(() => _amc = amc);
    } catch (e) {
      // Keep the last numbers (or the dash) when the call fails.
      debugPrint('[Home] AMC summary failed: $e');
    }
    final counts = await Future.wait([_amcListCount(AmcTab.assigned), _amcListCount(AmcTab.delayed)]);
    if (!mounted) return;
    setState(() {
      _amcAssigned = counts[0];
      _amcDelayed = counts[1];
    });
  }

  /// The total of [tab]'s list, from the same search the list sends (its
  /// statuses and date rule), one row asked for. Null offline.
  Future<int?> _amcListCount(AmcTab tab) async {
    final rule = amcDateRule(tab, const {});
    if (rule == null) return 0;
    final sent = amcServerDates(rule);
    try {
      final r = await ScheduledVisitRepository(context.read<ActivityFacilityBloc>().isar).fetchByWorkflowStatus(
        statuses: amcStatusesFor(tab),
        scheduledFrom: sent.from,
        scheduledTo: sent.to,
        delayed: sent.delayed,
        limit: 1,
      );
      return r.fromCache ? null : r.totalCount;
    } catch (e) {
      debugPrint('[Home] AMC ${tab.name} count failed: $e');
      return null;
    }
  }

  Future<void> _loadAmcBookmarks() async {
    final marks = AmcBookmarks(
      userId: context.read<AuthBloc>().state.maybeWhen(
        authenticated: (_, __, u) => u?.uuid ?? u?.userName ?? '',
        orElse: () => '',
      ),
    );
    try {
      final n = await marks.repo.count();
      if (mounted) setState(() => _amcBookmarks = n);
    } catch (e) {
      debugPrint('[Home] AMC bookmarks count failed: $e');
    } finally {
      marks.dispose();
    }
  }

  /// The AMC visit report left midway, if it is still to do (scheduled).
  Future<void> _loadAmcResume() async {
    final type = USER_TYPES.AMC.name;
    final store = ResumeStore();
    final e = await store.load(type);
    ScheduledVisit? v;
    if (e != null && mounted) {
      v = await ScheduledVisitRepository(context.read<ScheduledVisitBloc>().isar).readCachedVisit(e.activityFacilityId);
      if (v?.status != WORKFLOW_STATUS_AMC_FIELD_STAFF.SCHEDULED.name) {
        v = null;
        await store.clear(type, e.activityFacilityId);
      }
    }
    if (!mounted) return;
    setState(() {
      _amcResume = v == null ? null : e;
      _amcResumeVisit = v;
    });
  }

  Widget? _amcResumeCard() {
    final e = _amcResume;
    final v = _amcResumeVisit;
    if (e == null || v == null || !_modules.amc) return null;
    return FieldResumeCard(
      title: context.ui(HomeText.resumeTitle),
      subtitle: context.uiArgs(HomeText.resumeAmcBody, {'name': e.name}),
      step: e.done,
      total: e.total,
      stepCaption: context.uiArgs(HomeText.resumeStep, {'n': (e.done + 1).clamp(1, e.total), 'total': e.total}),
      continueLabel: context.ui(ReportText.continueText),
      onContinue: () async {
        _tab = _HomeTab.amc;
        _selectUserType();
        await openAmcVisit(context, v, AmcStatus.inProgress);
        if (mounted) unawaited(_loadAmcResume());
      },
    );
  }

  void _openInstallations([InstallationTab? tab]) {
    _tab = _HomeTab.installation;
    openInstallationsList(context, tab: tab?.name);
  }

  void _openBookmarked() {
    _tab = _HomeTab.installation;
    _selectUserType();
    context.router.push(FieldBookmarkedRoute());
  }

  void _openAmcBookmarked() {
    _tab = _HomeTab.amc;
    context.read<UserTypeBloc>().add(UserTypeEvent.typeSelected(USER_TYPES.AMC.name.toLowerCase()));
    context.router.push(FieldBookmarkedRoute(amc: true));
  }

  void _openAmc([String? tab]) {
    _tab = _HomeTab.amc;
    openAmcModule(context, tab: tab);
  }

  // ---- unsent reports (kept from the old Home until P10) ----

  void _maybeAskToSend(CacheSyncRecordState state) {
    if (!_routeActive || _popupShown || !mounted) return;
    final pending = state.maybeWhen(
      loaded: (_, n) => n,
      notFound: (n) => n,
      orElse: () => 0,
    );
    if (pending <= 0 || SyncPopupGuard.consumeSuppression()) return;
    _popupShown = true;
    unawaited(_askToSend(pending));
  }

  Future<void> _askToSend(int pending) async {
    final send = await showFieldModal<bool>(
      context,
      builder:
          (dialogContext) => FieldModal(
            icon: FieldModalIcon.warning,
            iconName: FieldIcons.upload,
            title: context.ui(HomeText.unsentTitle),
            body: context.uiArgs(HomeText.unsentBody, {'count': pending}),
            actions: [
              FieldButton.secondary(
                label: context.ui(HomeText.later),
                onPressed: () => Navigator.of(dialogContext).pop(false),
              ),
              FieldButton(
                label: context.ui(HomeText.sendNow),
                onPressed: () => Navigator.of(dialogContext).pop(true),
              ),
            ],
          ),
    );
    _popupShown = false;
    if (send == true && mounted) {
      context.read<AssetSubmissionBloc>().add(
        AssetSubmissionEvent.submitAllDrafts(userType: _installType.name),
      );
    }
  }

  void _onSubmission(BuildContext context, AssetSubmissionState state) {
    void closeProgress() {
      if (_syncRoute != null) {
        Navigator.of(context).removeRoute(_syncRoute!);
        _syncRoute = null;
      }
    }

    state.whenOrNull(
      bulkProgress: (_) {
        if (_syncRoute != null) return;
        _syncRoute = MaterialPageRoute(
          fullscreenDialog: true,
          builder: (_) => const BulkSendingPage(),
        );
        Navigator.of(context).push(_syncRoute!);
      },
      bulkFailure: (error) {
        closeProgress();
        if (isSessionExpiredMessage(error)) {
          handleSessionExpired(context);
          return;
        }
        showFieldToast(
          context,
          title: context.ui(HomeText.sendFailed),
          body: context.localizeError(error),
          tone: FieldTone.error,
        );
      },
      success: () {
        closeProgress();
        if (!_routeActive) return;
        showFieldToast(
          context,
          title: context.ui(HomeText.allSent),
          tone: FieldTone.success,
        );
        unawaited(_refresh());
      },
    );
  }

  // ---- build ----

  List<Widget> _installationRows() {
    final c = _counts;
    final sup = _installType == USER_TYPES.SUPERVISOR;
    FieldStatusCard row(
      UiText label,
      String icon,
      int? n,
      FieldStatusTone tone,
      VoidCallback onTap,
    ) => FieldStatusCard(
      label: sentenceCase(context.ui(label)),
      icon: icon,
      count: n,
      tone: tone,
      onTap: onTap,
    );
    VoidCallback open(InstallationTab t) => () => _openInstallations(t);
    return [
      row(
        HomeText.assigned,
        FieldIcons.stAssigned,
        c?.assigned,
        FieldStatusTone.primary,
        open(InstallationTab.assigned),
      ),
      if (sup)
        row(
          HomeText.forReview,
          FieldIcons.clipboardList,
          c?.forReview,
          FieldStatusTone.warning,
          open(InstallationTab.review),
        ),
      row(
        HomeText.approved,
        FieldIcons.stApproved,
        c?.approved,
        FieldStatusTone.success,
        open(InstallationTab.approved),
      ),
      row(
        HomeText.pendingApproval,
        FieldIcons.stPending,
        c?.pending,
        FieldStatusTone.warning,
        open(InstallationTab.pending),
      ),
      row(
        HomeText.rejected,
        FieldIcons.stRejected,
        c?.rejected,
        FieldStatusTone.error,
        open(InstallationTab.rejected),
      ),
      // Projects is hidden until its list is built (kShowProjectsRow).
      if (kShowProjectsRow)
        row(
          HomeText.projects,
          FieldIcons.stProjects,
          c?.projects,
          FieldStatusTone.primary,
          () => showComingSoon(context),
        ),
      row(
        HomeText.bookmarked,
        FieldIcons.stBookmarked,
        c?.bookmarked,
        FieldStatusTone.success,
        _openBookmarked,
      ),
    ];
  }

  List<Widget> _amcRows() {
    final a = _amc;
    FieldStatusCard row(
      UiText label,
      String icon,
      int? n,
      FieldStatusTone tone,
      String tab,
    ) => FieldStatusCard(
      label: sentenceCase(context.ui(label)),
      icon: icon,
      count: n,
      tone: tone,
      onTap: () => _openAmc(tab),
    );
    return [
      row(
        HomeText.amcAssigned,
        FieldIcons.stAssigned,
        _amcAssigned,
        FieldStatusTone.primary,
        'assigned',
      ),
      row(
        HomeText.delayed,
        FieldIcons.stPending,
        _amcDelayed,
        FieldStatusTone.error,
        'delayed',
      ),
      row(
        HomeText.amcPendingApproval,
        FieldIcons.stPending,
        a?.pendingApproval,
        FieldStatusTone.warning,
        'pending',
      ),
      row(
        AmcText.tabPendingCode,
        FieldIcons.stCode,
        a?.pendingCode,
        FieldStatusTone.primary,
        'pendingCode',
      ),
      row(
        HomeText.rejected,
        FieldIcons.stRejected,
        a?.rejected,
        FieldStatusTone.error,
        'rejected',
      ),
      row(
        HomeText.approved,
        FieldIcons.stApproved,
        a?.approved,
        FieldStatusTone.success,
        'approved',
      ),
      FieldStatusCard(
        label: sentenceCase(context.ui(HomeText.bookmarked)),
        icon: FieldIcons.stBookmarked,
        count: _amcBookmarks,
        tone: FieldStatusTone.success,
        onTap: _openAmcBookmarked,
      ),
    ];
  }

  @override
  Widget build(BuildContext context) {
    final m = _modules;
    final dueCards = [
      if (m.installation != null)
        FieldDueCard(
          label: context.ui(HomeText.dueInstallations),
          icon: FieldIcons.wrench,
          count: _counts?.due,
          full: !m.both,
          onTap: () => _openInstallations(),
        ),
      if (m.amc)
        FieldDueCard(
          label: context.ui(HomeText.dueAmcs),
          icon: FieldIcons.cogs,
          count: _amc?.due,
          full: !m.both,
          onTap: _openAmc,
        ),
    ];

    return MultiBlocListener(
      listeners: [
        BlocListener<AssetSubmissionBloc, AssetSubmissionState>(
          listener: _onSubmission,
        ),
        BlocListener<CacheSyncRecordBloc, CacheSyncRecordState>(
          listener: (_, s) => _maybeAskToSend(s),
        ),
      ],
      child: FieldMdmsGate(
        module:
            m.installation != null ? MdmsModule.installation : MdmsModule.amc,
        child: FieldHomeScreen(
          header: FieldAppHeader(
            elevated: false,
            onMenu: () => openSideMenu(context),
            menuLabel: context.ui(ShellText.menu),
            languages: appLanguages(context),
            currentLanguage: currentLanguage(context),
            onLanguageChanged: (code) => switchLanguage(context, code),
            languageLabel: context.ui(ShellText.changeLanguage),
          ),
          title: context.ui(HomeText.welcomeBack),
          dueCards: dueCards,
          resume: _resumeCard(),
          tabs:
              m.both
                  ? FieldTabs<_HomeTab>(
                    variant: FieldTabsVariant.header,
                    value: _tab,
                    onChanged:
                        (t) => setState(() {
                          _tab = t;
                          _selectUserType();
                        }),
                    items: [
                      FieldTabItem(
                        value: _HomeTab.installation,
                        label: context.ui(HomeText.tabInstallation),
                      ),
                      FieldTabItem(
                        value: _HomeTab.amc,
                        label: context.ui(HomeText.tabAmc),
                      ),
                    ],
                  )
                  : null,
          attentionTitle: context.ui(HomeText.needsAttention),
          // Final prototype: no "View all" next to Needs your attention.
          statusCards: _tab == _HomeTab.amc ? _amcRows() : _installationRows(),
          onRefresh: _refresh,
          bottomNav: appBottomNav(context, AppNavTab.home),
        ),
      ),
    );
  }
}

/// Design rows are sentence case ("New report", "For review"); the old
/// status names are Title Case. Lowers Title-case words after the first,
/// keeps acronyms (AMC) and scripts without case as they are.
@visibleForTesting
String sentenceCase(String text) {
  final words = text.split(' ');
  for (var i = 1; i < words.length; i++) {
    final w = words[i];
    if (w.length > 1 && w[0] != w[0].toLowerCase() && w.substring(1) == w.substring(1).toLowerCase()) {
      words[i] = w.toLowerCase();
    }
  }
  return words.join(' ');
}
