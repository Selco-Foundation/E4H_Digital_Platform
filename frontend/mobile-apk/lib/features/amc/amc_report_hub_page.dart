import 'dart:async';

import 'package:field_ui/field_ui.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../blocs/scheduled_visit/scheduled_visit.dart';
import '../../model/scheduled_visit/scheduled_visit.dart';
import '../../repositories/dynamic_form_repo.dart';
import '../../repositories/scheduled_visit_repo.dart';
import '../../router/app_router.dart';
import '../../utils/utils.dart';
import '../i18n/amc_text.dart';
import '../i18n/report_text.dart';
import '../i18n/shell_text.dart';
import '../i18n/ui_text.dart';
import '../report/form_step_page.dart';
import '../shell/app_languages.dart';
import '../shell/bottom_nav.dart';
import '../shell/side_menu.dart';
import 'amc_data.dart';
import 'amc_form_store.dart';
import 'amc_item.dart';
import 'amc_photo_store.dart';
import 'amc_rejection.dart';
import '../home/resume_store.dart';

/// A2/A3: the AMC visit report as steps (report hub pattern): the AMC form,
/// photos, then Send for approval, which opens the Sending screen and then
/// the end user code. A rejected visit (rework) shows the reviewer's reasons;
/// as on the old media page, every reason must be ticked before resubmitting.
@RoutePage(name: 'FieldAmcReportRoute')
class AmcReportHubPage extends StatefulWidget {
  const AmcReportHubPage({super.key, required this.visit});

  final ScheduledVisit visit;

  @override
  State<AmcReportHubPage> createState() => _AmcReportHubPageState();
}

class _AmcReportHubPageState extends State<AmcReportHubPage> {
  bool _loading = true;
  bool _form = false;
  bool _photos = false;
  bool _failedSend = false;
  final Set<int> _ticked = {};
  late final bool _rework = isAmcRejected(widget.visit);
  late final List<AmcRejectionReason> _reasons = _rework ? amcRejectionReasons(widget.visit) : const [];

  bool get _allTicked => _ticked.length == _reasons.length;
  bool get _canSend => _form && _allTicked;

  String get _id => widget.visit.id ?? '';

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    final isar = context.read<ScheduledVisitBloc>().isar;
    final form = await AmcDynamicFormRepository().hasFormForSchema(
      isar: isar,
      scheduledVisitId: _id,
      schemaKey: kAmcFormSchema,
    );
    final photos = await AmcPhotoStore(isar).hasPhotos(_id);
    final failed = await ScheduledVisitRepository(isar).isFailedScheduledVisitInCache(scheduledVisitId: _id);
    if (!mounted) return;
    setState(() {
      _form = form;
      _photos = photos;
      _failedSend = failed;
      _loading = false;
    });
    // Home's "Continue where you left" (AMC tab), not for rework.
    if (!_rework) {
      unawaited(
        ResumeStore().update(
          USER_TYPES.AMC.name,
          ResumeEntry(
            activityFacilityId: _id,
            name: AmcFacts(widget.visit).name,
            done: (form ? 1 : 0) + (photos ? 1 : 0),
            total: kAmcSteps,
          ),
        ),
      );
    }
  }

  Future<void> _open(PageRouteInfo route) async {
    await context.router.push<Object?>(route);
    if (mounted) _load();
  }

  void _openForm() => _open(
    FieldFormStepRoute(
      form: FormStepRef(schemaName: kAmcFormSchema, title: context.ui(AmcText.formTitle)),
      activityFacilityId: _id,
      userType: USER_TYPES.AMC.name,
      backend: AmcFormBackend(context.read<ScheduledVisitBloc>().isar, widget.visit),
      navTab: AppNavTab.amc,
    ),
  );

  /// Old media page "Submit": the Sending screen sends the report through
  /// the background sender and then asks for the end user's code.
  /// Blocks a quick second tap from opening a second Sending screen.
  bool _sendOpened = false;

  void _send() {
    if (_sendOpened) return;
    if (!_form) {
      showFieldToast(context, title: context.ui(AmcText.formFirst), tone: FieldTone.warning);
      return;
    }
    if (!_allTicked) {
      showFieldToast(context, title: context.ui(AmcText.tickReasons), tone: FieldTone.warning);
      return;
    }
    _sendOpened = true;
    context.router.push(FieldAmcSendRoute(visit: widget.visit)).whenComplete(() {
      if (mounted) _sendOpened = false;
    });
  }

  FieldReportStep _step(String title, String subtitle, FieldReportStepState state, VoidCallback? onTap) {
    final label = switch (state) {
      FieldReportStepState.done => ReportText.done,
      FieldReportStepState.inProgress => ReportText.inProgress,
      FieldReportStepState.locked => ReportText.locked,
      FieldReportStepState.needsFix => ReportText.needsFix,
      FieldReportStepState.notStarted => ReportText.notStarted,
    };
    return FieldReportStep(title: title, subtitle: subtitle, state: state, stateLabel: context.ui(label), onTap: onTap);
  }

  /// Steps keep the old names (AMC Report, Images); the last one is the
  /// final prototype's Code and Send. On rework, Resubmit is the footer.
  List<FieldReportStep> _steps() => [
    _step(
      context.ui(AmcText.formTitle),
      context.ui(AmcText.formSub),
      _form ? FieldReportStepState.done : FieldReportStepState.notStarted,
      _openForm,
    ),
    _step(
      context.ui(AmcText.photosTitle),
      context.ui(AmcText.photosSub),
      _photos ? FieldReportStepState.done : FieldReportStepState.notStarted,
      () => _open(FieldAmcPhotosRoute(visit: widget.visit)),
    ),
    if (!_rework)
      _step(
        context.ui(AmcText.codeStep),
        context.ui(AmcText.sendSub),
        _canSend ? FieldReportStepState.notStarted : FieldReportStepState.locked,
        _canSend ? _send : null,
      ),
  ];

  /// Rework: "Resubmit for approval" under the steps, once the form is saved
  /// and every reason is ticked (old rule).
  Widget? _footer() {
    if (!_rework || _loading) return null;
    final left = _reasons.length - _ticked.length;
    final hint = !_form
        ? context.ui(AmcText.formFirst)
        : left > 0
        ? (left == 1 ? context.ui(AmcText.tickMoreOne) : context.uiArgs(AmcText.tickMore, {'n': left}))
        : null;
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      FieldButton(
        label: context.ui(ReportText.resubmit),
        size: FieldButtonSize.md,
        fullWidth: true,
        onPressed: _canSend ? _send : null,
      ),
      if (hint != null) ...[
        const SizedBox(height: FieldSpace.s2),
        Text(hint, textAlign: TextAlign.center, style: FieldText.caption.copyWith(color: FieldColors.textSecondary)),
      ],
    ]);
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
    final facts = AmcFacts(widget.visit);
    final steps = _loading ? const <FieldReportStep>[] : _steps();
    final done = steps.where((s) => s.state == FieldReportStepState.done).length;
    return FieldReportHubScreen(
        header: header,
        title: context.ui(AmcText.title),
        onBack: () => context.router.maybePop(),
        backLabel: context.ui(ShellText.back),
        name: facts.name,
        // Final prototype: "Solar system · Block, District".
        subtitle: [amcSystemText(context, facts), facts.place].where((e) => e.isNotEmpty).join(' · '),
        notice: context.ui(ReportText.saved),
        banner: _banner(),
        progressCaption: context.uiArgs(ReportText.stepsDone, {'n': done, 'm': steps.length}),
        steps: steps,
        onLockedTap: _send,
        footer: _footer(),
        loading: _loading,
        onRefresh: _load,
        bottomNav: appBottomNav(context, AppNavTab.amc),
    );
  }

  Widget? _banner() {
    final failed = _failedSend ? FieldNotice(context.ui(AmcText.failedSend), tone: FieldTone.warning) : null;
    if (!_rework) return failed;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (failed != null) ...[failed, const SizedBox(height: FieldSpace.s2)],
        FieldStatusNote(
          title: widget.visit.displayDate == null
              ? context.ui(AmcText.rejectedTitle)
              : context.uiArgs(ReportText.rejectedOn, {'date': fieldDateText(widget.visit.displayDate!.toLocal())}),
          body: context.ui(AmcText.rejectedBody),
          hint: _reasons.isEmpty ? null : context.ui(AmcText.tickReasons),
        ),
        const SizedBox(height: FieldSpace.s2),
        FieldCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              FieldSectionHeading(context.ui(AmcText.reasonsTitle)),
              const SizedBox(height: FieldSpace.s2),
              if (_reasons.isEmpty)
                Text(context.ui(AmcText.noReasons), style: FieldText.body9.copyWith(color: FieldColors.textSecondary))
              else
                for (var i = 0; i < _reasons.length; i++) ...[
                  FieldCheckbox(
                    dense: true,
                    label: _reasons[i].reason,
                    value: _ticked.contains(i),
                    onChanged: (v) => setState(() => v ? _ticked.add(i) : _ticked.remove(i)),
                  ),
                  if (_reasons[i].comment != null)
                    Padding(
                      padding: const EdgeInsets.only(left: FieldSpace.s8, top: FieldSpace.s1),
                      child: FieldReviewerNote(_reasons[i].comment!, label: context.ui(ReportText.reviewer)),
                    ),
                  if (i < _reasons.length - 1) const SizedBox(height: FieldSpace.s4),
                ],
            ],
          ),
        ),
      ],
    );
  }
}
