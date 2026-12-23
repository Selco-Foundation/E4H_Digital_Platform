import 'dart:async';

import 'package:field_ui/field_ui.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../blocs/amc_otp/amc_otp.dart';
import '../../model/scheduled_visit/scheduled_visit.dart';
import '../../router/app_router.dart';
import '../../utils/extensions.dart';
import '../../utils/utils.dart';
import '../home/resume_store.dart';
import '../i18n/amc_text.dart';
import '../i18n/installations_text.dart';
import '../i18n/report_text.dart';
import '../i18n/shell_text.dart';
import '../i18n/ui_text.dart';
import '../shell/app_languages.dart';
import '../shell/bottom_nav.dart';
import '../shell/side_menu.dart';
import 'amc_actions.dart';
import 'amc_item.dart';

/// Length of the end user's code (old OTP boxes).
const kAmcCodeLength = 4;

/// Seconds before the code can be sent again (final prototype).
const kAmcResendWait = 30;

/// Final prototype "Code and Send" (old AMC OTP page): the health staff and
/// their phone, the 4-digit code they got by SMS, resend after 30 s, Submit
/// (moves the visit to Pending Approval, then the Sent screen) and, right
/// after sending, "Save and Get Code Later" (the visit waits under Pending
/// code). The report itself was sent just before (AMC Send screen), which
/// is when the server texts the code.
@RoutePage(name: 'FieldAmcCodeRoute')
class AmcCodePage extends StatefulWidget {
  const AmcCodePage({super.key, required this.visit});

  final ScheduledVisit visit;

  @override
  State<AmcCodePage> createState() => _AmcCodePageState();
}

class _AmcCodePageState extends State<AmcCodePage> {
  final _code = TextEditingController();
  String? _error;
  bool _sent = false;
  int _wait = 0;
  Timer? _timer;

  String get _id => widget.visit.id ?? '';

  @override
  void initState() {
    super.initState();
    // Opened right after sending: the code has just gone out.
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted && !_fromList) _startWait();
    });
  }

  @override
  void dispose() {
    _timer?.cancel();
    _code.dispose();
    super.dispose();
  }

  void _startWait() {
    _timer?.cancel();
    setState(() => _wait = kAmcResendWait);
    _timer = Timer.periodic(const Duration(seconds: 1), (t) {
      if (!mounted) return t.cancel();
      setState(() => _wait = _wait > 0 ? _wait - 1 : 0);
      if (_wait == 0) t.cancel();
    });
  }

  void _submit() {
    final code = _code.text.trim();
    if (code.length != kAmcCodeLength || _id.isEmpty) return;
    FocusManager.instance.primaryFocus?.unfocus();
    setState(() => _error = null);
    // Same values the old page sent.
    context.read<AmcOtpBloc>().add(
      AmcOtpEvent.submit(
        visitId: _id,
        schemaCode: '12345678',
        version: 1,
        otp: code,
      ),
    );
  }

  /// Opened from the AMC list: a normal pop back to it.
  bool get _fromList {
    final stack = context.router.stack;
    return stack.length > 1 &&
        stack[stack.length - 2].name == FieldAmcRoute.name;
  }

  /// Opened right after sending (it replaced the Sending screen): the visit
  /// now waits for the code, so back rebuilds Home → AMC list on that tab
  /// instead of returning to the sent report.
  void _backToPendingCode() =>
      openAmcModule(context, tab: AmcTab.pendingCode.name, fresh: true);

  /// "Save and Get Code Later": the report is already sent; the code is
  /// entered later from the Pending code tab.
  void _later() {
    showFieldToast(
      context,
      title: context.ui(AmcText.codeLaterDone),
      tone: FieldTone.success,
    );
    _backToPendingCode();
  }

  // The page only blocks the pop when it must rebuild the list; calling
  // maybePop() under a blocking PopScope re-entered this callback forever and
  // froze the app.
  void _back() {
    if (_sent) return _toList(AmcTab.pending);
    _fromList ? context.router.maybePop() : _backToPendingCode();
  }

  void _toList(AmcTab tab) =>
      openAmcModule(context, tab: tab.name, fresh: true);

  void _resend() {
    if (_id.isEmpty || _wait > 0) return;
    context.read<AmcOtpBloc>().add(AmcOtpEvent.resend(visitId: _id));
  }

  void _onState(BuildContext context, AmcOtpState state) {
    state.whenOrNull(
      resendSuccess: () {
        showFieldToast(
          context,
          title: context.ui(AmcText.codeResent),
          tone: FieldTone.success,
        );
        _startWait();
      },
      submitSuccess: () {
        unawaited(ResumeStore().clear(USER_TYPES.AMC.name, _id));
        setState(() => _sent = true);
      },
      failure: (error) {
        if (isSessionExpiredMessage(error)) {
          handleSessionExpired(context);
          return;
        }
        setState(() => _error = context.localizeError(error));
      },
    );
  }

  /// Final prototype "Report sent": timeline, the visit, and the way on.
  Widget _sentView() {
    final f = AmcFacts(widget.visit);
    final system = amcSystemText(context, f);
    return FieldOutcomeView(
      top: const FieldResultIcon(success: true),
      title: context.ui(ReportText.sentTitle),
      message: context.ui(ReportText.sentBody),
      content: [
        FieldTimeline(
          items: [
            FieldTimelineItem(
              state: FieldTimelineState.done,
              title: context.ui(AmcText.sentSaved),
              subtitle: context.ui(AmcText.sentSavedSub),
            ),
            FieldTimelineItem(
              state: FieldTimelineState.done,
              title: context.ui(AmcText.sentVerified),
              subtitle: context.ui(AmcText.sentVerifiedSub),
            ),
            FieldTimelineItem(
              state: FieldTimelineState.pending,
              title: context.ui(ReportText.sentPending),
              subtitle: context.ui(AmcText.sentPendingSub),
            ),
          ],
        ),
        FieldInstallationInfo(
          name: f.name,
          place: f.place,
          details: [
            if (system.isNotEmpty)
              (context.ui(InstallationsText.solarSystem), system),
            (
              context.ui(AmcText.lastService),
              f.lastService == null
                  ? context.ui(AmcText.noServiceYet)
                  : fieldDateText(f.lastService!.toLocal()),
            ),
            (context.ui(AmcText.visitDate), fieldDateText(DateTime.now())),
          ],
        ),
      ],
      actions: [
        FieldButton.secondary(
          label: context.ui(AmcText.backToVisits),
          onPressed: () => _toList(AmcTab.pending),
        ),
        FieldButton(
          label: context.ui(AmcText.nextVisit),
          onPressed: () => openNextAmcVisit(context, exceptId: _id),
        ),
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
    final state = context.watch<AmcOtpBloc>().state;
    final submitting = state.maybeWhen(
      submitLoading: () => true,
      orElse: () => false,
    );
    final resending = state.maybeWhen(
      resendLoading: () => true,
      orElse: () => false,
    );
    final facility = widget.visit.facility;
    final phone = lastPhoneDigits(
      facility?.facility_poc_phone ?? '****',
      count: 4,
    );
    final name = (facility?.facility_poc_name ?? '').trim();
    final busy = submitting || resending;
    final fromList = _fromList;
    final filled = context.ui(ReportText.filledForYou);
    return PopScope(
      canPop: fromList && !_sent,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop) _sent ? _toList(AmcTab.pending) : _backToPendingCode();
      },
      child: BlocListener<AmcOtpBloc, AmcOtpState>(
        listener: _onState,
        child: FieldPageScaffold(
          header: header,
          bottomNav: appBottomNav(context, AppNavTab.amc),
          body:
              _sent
                  ? Padding(
                    padding: const EdgeInsets.only(top: FieldSpace.s4),
                    child: _sentView(),
                  )
                  : Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      FieldPageTitle(
                        context.ui(AmcText.codeStep),
                        onBack: _back,
                        backLabel: context.ui(ShellText.back),
                      ),
                      const SizedBox(height: FieldSpace.s4),
                      FieldSectionCard(
                        icon: FieldIcons.fileText,
                        title: context.ui(AmcText.codeTitle),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            FieldInput(
                              key: const ValueKey('amc-health-staff'),
                              label: context.ui(AmcText.healthStaff),
                              initialValue: name.isEmpty ? '—' : name,
                              prefilled: filled,
                            ),
                            const SizedBox(height: FieldSpace.s4),
                            FieldInput(
                              key: const ValueKey('amc-phone'),
                              label: context.ui(AmcText.phoneNumber),
                              initialValue:
                                  '${context.ui(AmcText.codeMaskedPhone)} $phone',
                              prefilled: filled,
                            ),
                            const SizedBox(height: FieldSpace.s6),
                            FieldCodeInput(
                              length: kAmcCodeLength,
                              controller: _code,
                              label: context.ui(AmcText.codeLabel),
                              autofocus: true,
                              expand: true,
                              error: _error,
                              onChanged: (_) => setState(() => _error = null),
                            ),
                            const SizedBox(height: FieldSpace.s6),
                            FieldButton.secondary(
                              label:
                                  resending
                                      ? context.ui(AmcText.codeResending)
                                      : _wait > 0
                                      ? context.uiArgs(AmcText.resendIn, {
                                        'n': _wait,
                                      })
                                      : context.ui(AmcText.codeResend),
                              size: FieldButtonSize.md,
                              fullWidth: true,
                              processing: resending,
                              onPressed: busy || _wait > 0 ? null : _resend,
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: FieldSpace.s4),
                      FieldNotice(
                        context.ui(AmcText.codeNetwork),
                        tone: FieldTone.info,
                      ),
                      const SizedBox(height: FieldSpace.s6),
                      FieldButton(
                        label: context.ui(AmcText.codeSubmit),
                        size: FieldButtonSize.md,
                        fullWidth: true,
                        processing: submitting,
                        onPressed:
                            _code.text.trim().length == kAmcCodeLength && !busy
                                ? _submit
                                : null,
                      ),
                      if (!fromList) ...[
                        const SizedBox(height: FieldSpace.s2),
                        FieldButton.tertiary(
                          label: context.ui(AmcText.codeLater),
                          fullWidth: true,
                          onPressed: busy ? null : _later,
                        ),
                      ],
                    ],
                  ),
        ),
      ),
    );
  }
}
