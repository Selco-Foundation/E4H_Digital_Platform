import 'package:field_ui/field_ui.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../blocs/asset_submission/asset_submission.dart';
import '../../blocs/selected_activity_facility/selected_activity_facility.dart';
import '../../router/app_router.dart';
import '../../utils/extensions.dart';
import '../../utils/operation_progress.dart';
import '../../utils/sync_popup_guard.dart';
import '../../utils/utils.dart';
import '../../utils/error_localization.dart';
import '../i18n/installations_text.dart';
import '../i18n/report_text.dart';
import '../i18n/shell_text.dart';
import '../i18n/ui_text.dart';
import '../installations/installation_card_view.dart';
import '../installations/installation_item.dart';
import '../shell/app_languages.dart';
import '../shell/bottom_nav.dart';
import '../shell/side_menu.dart';

/// The design's four parts, mapped onto the old submit stages.
const _parts = <(UiText, List<String>)>[
  (ReportText.partDetails, ['preparing_submission', 'checking_saved_asset_data', 'starting_secure_upload_service']),
  (ReportText.partPhotos, ['uploading_asset_media', 'uploading_completion_reports']),
  (ReportText.partForms, ['submitting_bom', 'submitting_assets']),
  (ReportText.partFinal, ['finalizing_workflow_submission', 'cleaning_up_local_cache', 'submission_successful']),
];

/// Timeline of the sending screen for [stageKey] (an old submit stage).
List<FieldTimelineItem> sendingTimeline(String? stageKey, String Function(UiText) t) {
  final at = submitStages.indexWhere((s) => s.key == stageKey);
  final now = at < 0 ? 0 : at;
  return [
    for (final (title, keys) in _parts)
      () {
        final first = submitStages.indexWhere((s) => s.key == keys.first);
        final last = submitStages.indexWhere((s) => s.key == keys.last);
        final state =
            now > last
                ? FieldTimelineState.done
                : now >= first
                ? FieldTimelineState.now
                : FieldTimelineState.waiting;
        return FieldTimelineItem(
          state: state,
          title: t(title),
          subtitle: t(switch (state) {
            FieldTimelineState.done => ReportText.partSent,
            FieldTimelineState.now => ReportText.partSending,
            _ => ReportText.partWaiting,
          }),
        );
      }(),
  ];
}

/// I5: Sending report (ring + parts), then Report sent or Report not sent
/// (reason, Submit later / Try again). Follows the background submit job.
/// Replaces the old progress overlay and the submitted success page.
@RoutePage(name: 'FieldSendProgressRoute')
class SendProgressPage extends StatefulWidget {
  const SendProgressPage({
    super.key,
    required this.activityFacilityId,
    required this.facilityId,
    required this.userType,
  });

  final String activityFacilityId;
  final String facilityId;
  final String userType;

  @override
  State<SendProgressPage> createState() => _SendProgressPageState();
}

class _SendProgressPageState extends State<SendProgressPage> {
  InstallationFacts? _facts;

  @override
  void initState() {
    super.initState();
    final wf = context.read<SelectedActivityFacilityBloc>().state.whenOrNull(selected: (wf) => wf);
    if (wf != null) _facts = InstallationFacts(wf);
    context.read<AssetSubmissionBloc>().add(AssetSubmissionEvent.watch(widget.activityFacilityId));
  }

  void _leave(InstallationTab tab) {
    final bloc = context.read<AssetSubmissionBloc>();
    if (bloc.state.maybeWhen(failure: (_) => true, success: () => true, orElse: () => false)) {
      bloc.add(const AssetSubmissionEvent.dismiss());
    }
    SyncPopupGuard.suppressNextHomePopup();
    openInstallationsList(context, tab: tab.name, fresh: true);
  }

  void _retry() => context.read<AssetSubmissionBloc>().add(
    AssetSubmissionEvent.retry(
      activityFacilityId: widget.activityFacilityId,
      facilityId: widget.facilityId,
      userType: widget.userType,
    ),
  );

  void _onState(BuildContext context, AssetSubmissionState state) {
    state.whenOrNull(
      failure: (p) {
        if (isSessionExpiredMessage(p.errorMessage)) handleSessionExpired(context);
      },
    );
  }

  Widget _info() {
    final f = _facts;
    if (f == null) return const SizedBox.shrink();
    final start = f.start;
    return FieldInstallationInfo(
      name: f.name,
      place: f.place,
      details: [
        if (f.system.isNotEmpty || f.systemType.isNotEmpty)
          (context.ui(InstallationsText.solarSystem), solarSystemText(context, f)),
        if (f.state.isNotEmpty) (context.ui(InstallationsText.state), f.state),
        if (start != null) (context.ui(InstallationsText.startDate), fieldDateText(start)),
      ],
    );
  }

  Widget _sending(OperationProgressModel? p) {
    final pct = (p?.progressPercent ?? 0).clamp(0, 100);
    return FieldOutcomeView(
      top: FieldProgressRing(value: pct / 100, label: '$pct%'),
      title: context.ui(ReportText.sendingTitle),
      message: context.ui(ReportText.sendingBody),
      content: [FieldTimeline(items: sendingTimeline(p?.stageKey, context.ui))],
      actions: [
        FieldButton.secondary(
          label: context.ui(ReportText.sendLater),
          fullWidth: true,
          onPressed: () => _leave(InstallationTab.pending),
        ),
      ],
    );
  }

  Widget _sent() => FieldOutcomeView(
    top: const FieldResultIcon(),
    title: context.ui(ReportText.sentTitle),
    message: context.ui(ReportText.sentBody),
    content: [
      FieldTimeline(
        items: [
          FieldTimelineItem(
            state: FieldTimelineState.done,
            title: context.ui(ReportText.sentSubmitted),
            subtitle: context.ui(ReportText.sentAllParts),
          ),
          FieldTimelineItem(
            state: FieldTimelineState.pending,
            title: context.ui(ReportText.sentPending),
            subtitle: context.ui(ReportText.sentPendingSub),
          ),
        ],
      ),
      const SizedBox(height: FieldSpace.s6),
      _info(),
    ],
    actions: [
      FieldButton.secondary(
        label: context.ui(ReportText.backToReports),
        onPressed: () => _leave(InstallationTab.pending),
      ),
      FieldButton(label: context.ui(ReportText.nextInstallation), onPressed: () => _leave(InstallationTab.assigned)),
    ],
  );

  Widget _notSent(OperationProgressModel p) => FieldOutcomeView(
    top: const FieldResultIcon(success: false),
    title: context.ui(ReportText.notSentTitle),
    message: context.ui(ReportText.notSentBody),
    detail: p.errorMessage == null ? null : context.localizeError(p.errorMessage!),
    content: [_info()],
    // A facility removed from the plan (or unassigned): its local report was
    // discarded and can never be sent, so only the way back is offered.
    actions:
        errorMessageKey(p.errorMessage) == ErrorKeys.facilityRemoved
            ? [
              FieldButton(
                label: context.ui(ReportText.backToReports),
                onPressed: () => _leave(InstallationTab.assigned),
              ),
            ]
            : [
              FieldButton.secondary(
                label: context.ui(ReportText.submitLater),
                onPressed: () => _leave(InstallationTab.pending),
              ),
              FieldButton(label: context.ui(ReportText.tryAgain), onPressed: _retry),
            ],
  );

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
    return BlocConsumer<AssetSubmissionBloc, AssetSubmissionState>(
      listener: _onState,
      builder: (context, state) {
        final body = state.maybeWhen(
          success: _sent,
          failure: _notSent,
          inProgress: _sending,
          orElse: () => _sending(null),
        );
        final done = state.maybeWhen(success: () => true, failure: (_) => true, orElse: () => false);
        return PopScope(
          // Phone back: same as Save and send later / Back to reports.
          canPop: false,
          onPopInvokedWithResult: (didPop, _) {
            if (!didPop) _leave(InstallationTab.pending);
          },
          child: FieldPageScaffold(
            header: header,
            bottomNav: done ? appBottomNav(context, AppNavTab.installations) : null,
            body: Padding(padding: const EdgeInsets.only(top: FieldSpace.s4), child: body),
          ),
        );
      },
    );
  }
}

/// I5 look for sending all unsent reports from Home (several at once): the
/// same ring, "Sending N reports" and "n of N sent". Replaces the old sync
/// loading page; Home closes it when the bulk send ends.
class BulkSendingPage extends StatelessWidget {
  const BulkSendingPage({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocBuilder<AssetSubmissionBloc, AssetSubmissionState>(
      builder: (context, state) {
        final p = state.maybeWhen(bulkProgress: (p) => p, orElse: () => null);
        final pct = (p?.progressPercent ?? 0).clamp(0, 100);
        final total = p?.total ?? 0;
        return PopScope(
          canPop: false,
          child: FieldPageScaffold(
            body: Padding(
              padding: const EdgeInsets.only(top: FieldSpace.s8 * 2),
              child: FieldOutcomeView(
                top: FieldProgressRing(value: pct / 100, label: '$pct%'),
                title: context.uiArgs(ReportText.sendingMany, {'total': total}),
                message: context.ui(ReportText.sendingBody),
                detail:
                    total == 0
                        ? null
                        : context.uiArgs(ReportText.sentOfTotal, {'n': p?.completed ?? 0, 'total': total}),
              ),
            ),
          ),
        );
      },
    );
  }
}
