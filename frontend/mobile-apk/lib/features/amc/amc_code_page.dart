import 'package:field_ui/field_ui.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../blocs/amc_otp/amc_otp.dart';
import '../../model/scheduled_visit/scheduled_visit.dart';
import '../../router/app_router.dart';
import '../../utils/extensions.dart';
import '../../utils/utils.dart';
import '../i18n/amc_text.dart';
import '../i18n/shell_text.dart';
import '../i18n/ui_text.dart';
import '../shell/app_languages.dart';
import '../shell/bottom_nav.dart';
import '../shell/side_menu.dart';
import 'amc_item.dart';

/// Length of the end user's code (old OTP boxes).
const kAmcCodeLength = 4;

/// A2: the end user's code for the AMC visit (old AMC OTP page): the code
/// sent by SMS to the end user, resend, and Submit, which moves the visit to
/// Pending Approval.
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

  String get _id => widget.visit.id ?? '';

  @override
  void dispose() {
    _code.dispose();
    super.dispose();
  }

  void _submit() {
    final code = _code.text.trim();
    if (code.length != kAmcCodeLength || _id.isEmpty) return;
    FocusManager.instance.primaryFocus?.unfocus();
    setState(() => _error = null);
    // Same values the old page sent.
    context.read<AmcOtpBloc>().add(AmcOtpEvent.submit(visitId: _id, schemaCode: '12345678', version: 1, otp: code));
  }

  /// Opened from the AMC list: back to it. Opened right after sending (it
  /// replaced the Sending screen): the visit now waits for the code, so back
  /// rebuilds Home → AMC list instead of returning to the sent report.
  void _back() {
    final stack = context.router.stack;
    final below = stack.length > 1 ? stack[stack.length - 2].name : null;
    if (below == FieldAmcRoute.name) {
      context.router.maybePop();
    } else {
      openAmcModule(context, tab: AmcTab.pendingCode.name, fresh: true);
    }
  }

  void _resend() {
    if (_id.isEmpty) return;
    context.read<AmcOtpBloc>().add(AmcOtpEvent.resend(visitId: _id));
  }

  void _onState(BuildContext context, AmcOtpState state) {
    state.whenOrNull(
      resendSuccess: () => showFieldToast(context, title: context.ui(AmcText.codeResent), tone: FieldTone.success),
      submitSuccess: () {
        showFieldToast(context, title: context.ui(AmcText.codeVerified), tone: FieldTone.success);
        openAmcModule(context, tab: AmcTab.pending.name, fresh: true);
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
    final submitting = state.maybeWhen(submitLoading: () => true, orElse: () => false);
    final resending = state.maybeWhen(resendLoading: () => true, orElse: () => false);
    final facility = widget.visit.facility;
    final phone = lastPhoneDigits(facility?.facility_poc_phone ?? '****', count: 4);
    final name = (facility?.facility_poc_name ?? '').trim();
    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop) _back();
      },
      child: BlocListener<AmcOtpBloc, AmcOtpState>(
        listener: _onState,
        child: FieldPageScaffold(
          header: header,
          bottomNav: appBottomNav(context, AppNavTab.amc),
          body: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              FieldPageTitle(context.ui(AmcText.codeTitle), onBack: _back, backLabel: context.ui(ShellText.back)),
              const SizedBox(height: FieldSpace.s2),
              Text(
                context.uiArgs(AmcText.codeSentTo, {'name': name.isEmpty ? '—' : name, 'phone': phone}),
                style: FieldText.body9.copyWith(color: FieldColors.textSecondary),
              ),
              const SizedBox(height: FieldSpace.s6),
              FieldCodeInput(
                length: kAmcCodeLength,
                controller: _code,
                label: context.ui(AmcText.codeLabel),
                autofocus: true,
                error: _error,
                onChanged: (_) => setState(() => _error = null),
              ),
              const SizedBox(height: FieldSpace.s3),
              Align(
                alignment: AlignmentDirectional.centerStart,
                child: FieldButton.tertiary(
                  label: context.ui(resending ? AmcText.codeResending : AmcText.codeResend),
                  size: FieldButtonSize.sm,
                  onPressed: resending || submitting ? null : _resend,
                ),
              ),
              const SizedBox(height: FieldSpace.s4),
              FieldNotice(context.ui(AmcText.codeNetwork), tone: FieldTone.info),
              const SizedBox(height: FieldSpace.s6),
              FieldButton(
                label: context.ui(AmcText.codeSubmit),
                size: FieldButtonSize.md,
                fullWidth: true,
                processing: submitting,
                onPressed: _code.text.trim().length == kAmcCodeLength && !submitting && !resending ? _submit : null,
              ),
            ],
          ),
        ),
      ),
    );
  }
}
