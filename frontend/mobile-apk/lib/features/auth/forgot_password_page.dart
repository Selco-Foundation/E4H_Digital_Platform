import 'dart:async';

import 'package:field_ui/field_ui.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../blocs/auth/user_otp.dart';
import '../../router/app_router.dart';
import '../../utils/extensions.dart';
import '../i18n/auth_text.dart';
import '../i18n/shell_text.dart';
import '../i18n/ui_text.dart';
import '../shell/app_languages.dart';

enum _Step { phone, otp, password }

/// Forgot password in the Welcome page look (not in the design). Same calls and
/// rules as the old three pages: send OTP to the registered mobile number,
/// keep the 4-digit OTP, then reset the password with both.
@RoutePage(name: 'FieldForgotPasswordRoute')
class FieldForgotPasswordPage extends StatefulWidget {
  const FieldForgotPasswordPage({super.key});

  @override
  State<FieldForgotPasswordPage> createState() => _FieldForgotPasswordPageState();
}

class _FieldForgotPasswordPageState extends State<FieldForgotPasswordPage> {
  static const _phoneLength = 10;
  static const _otpLength = 4;

  late final UserOtpBloc _bloc = context.read<UserOtpBloc>();
  final _phone = TextEditingController();
  final _otp = TextEditingController();
  final _pass = TextEditingController();
  final _confirm = TextEditingController();
  final _confirmFocus = FocusNode();

  _Step _step = _Step.phone;
  bool _touched = false;
  bool _resending = false;
  bool _showPass = false;
  bool _showConfirm = false;

  @override
  void initState() {
    super.initState();
    for (final c in [_phone, _pass, _confirm]) {
      c.addListener(() => setState(() {}));
    }
  }

  @override
  void dispose() {
    _bloc.add(const UserOtpEvent.clearOtp());
    for (final c in [_phone, _otp, _pass, _confirm]) {
      c.dispose();
    }
    _confirmFocus.dispose();
    super.dispose();
  }

  String get _phoneText => _phone.text.trim();

  String? get _phoneError {
    if (!_touched) return null;
    if (_phoneText.isEmpty) return context.ui(ForgotText.phoneRequired);
    if (_phoneText.length != _phoneLength) return context.ui(ForgotText.phoneInvalid);
    return null;
  }

  String? get _otpError => _touched && _otp.text.length != _otpLength ? context.ui(ForgotText.otpRequired) : null;

  String? get _passError => _touched && _pass.text.trim().isEmpty ? context.ui(ForgotText.passwordRequired) : null;

  String? get _confirmError {
    if (!_touched) return null;
    if (_confirm.text.trim().isEmpty) return context.ui(ForgotText.passwordRequired);
    if (_confirm.text.trim() != _pass.text.trim()) return context.ui(ForgotText.passwordMismatch);
    return null;
  }

  bool get _valid => switch (_step) {
    _Step.phone => _phoneText.length == _phoneLength,
    _Step.otp => _otp.text.length == _otpLength,
    _Step.password => _pass.text.trim().isNotEmpty && _confirm.text.trim() == _pass.text.trim(),
  };

  void _go(_Step step) => setState(() {
    _step = step;
    _touched = false;
  });

  void _back() {
    switch (_step) {
      case _Step.phone:
        unawaited(context.router.maybePop());
      case _Step.otp:
        _otp.clear();
        _go(_Step.phone);
      case _Step.password:
        _go(_Step.otp);
    }
  }

  void _submit() {
    setState(() => _touched = true);
    if (!_valid) return;
    FocusManager.instance.primaryFocus?.unfocus();
    switch (_step) {
      case _Step.phone:
        _bloc.add(UserOtpEvent.sendOtp(phone: _phoneText));
      case _Step.otp:
        _bloc.add(UserOtpEvent.storeOtp(otp: _otp.text));
      case _Step.password:
        _bloc.add(UserOtpEvent.resetPassword(newPassword: _confirm.text.trim()));
    }
  }

  void _resend() {
    _resending = true;
    _bloc.add(UserOtpEvent.sendOtp(phone: _phoneText));
  }

  void _onState(BuildContext context, UserOtpState state) {
    state.whenOrNull(
      error: (message) {
        _resending = false;
        showFieldToast(context, title: context.localizeError(message), tone: FieldTone.error);
      },
      sent: () {
        if (_resending) {
          _resending = false;
          showFieldToast(context, title: context.ui(ForgotText.otpResent), tone: FieldTone.success);
        } else if (_step == _Step.phone) {
          _go(_Step.otp);
        }
      },
      otpStored: (_) {
        if (_step == _Step.otp) _go(_Step.password);
      },
      success: () {
        showFieldToast(
          context,
          title: context.ui(ForgotText.changed),
          body: context.ui(ForgotText.changedBody),
          tone: FieldTone.success,
        );
        unawaited(context.router.maybePop());
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    return PopScope(
      canPop: _step == _Step.phone,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop) _back();
      },
      child: BlocConsumer<UserOtpBloc, UserOtpState>(
        listener: _onState,
        builder: (context, state) {
          final loading = state.maybeWhen(loading: () => true, orElse: () => false);
          final (title, body) = switch (_step) {
            _Step.phone => (context.ui(ForgotText.phoneTitle), context.ui(ForgotText.phoneBody)),
            _Step.otp => (context.ui(ForgotText.otpTitle), context.uiArgs(ForgotText.otpBody, {'phone': _phoneText})),
            _Step.password => (context.ui(ForgotText.passwordTitle), context.ui(ForgotText.passwordBody)),
          };
          // Same look as the Welcome (login) page.
          return FieldAuthLayout(
            title: title,
            subtitle: body,
            changeLanguageLabel: context.ui(ShellText.changeLanguage),
            languages: appLanguages(context),
            currentLanguage: currentLanguage(context),
            onLanguageChanged: (code) => switchLanguage(context, code),
            children: [
              ..._fields(context, loading),
              const SizedBox(height: FieldSpace.s6),
              _button(context, loading),
              const SizedBox(height: FieldSpace.s5),
              Center(child: FieldButton.tertiary(label: context.ui(ForgotText.back), onPressed: loading ? null : _back)),
            ],
          );
        },
      ),
    );
  }

  List<Widget> _fields(BuildContext context, bool loading) {
    switch (_step) {
      case _Step.phone:
        return [
          FieldInput(
            label: context.ui(ForgotText.phoneLabel),
            required: true,
            controller: _phone,
            placeholder: context.ui(ForgotText.phonePlaceholder),
            keyboardType: TextInputType.phone,
            textInputAction: TextInputAction.done,
            inputFormatters: [
              FilteringTextInputFormatter.digitsOnly,
              LengthLimitingTextInputFormatter(_phoneLength),
            ],
            autofillHints: const [AutofillHints.telephoneNumberNational],
            onSubmitted: (_) => _submit(),
            error: _phoneError,
          ),
        ];
      case _Step.otp:
        return [
          FieldCodeInput(
            length: _otpLength,
            controller: _otp,
            label: context.ui(ForgotText.otpLabel),
            autofocus: true,
            error: _otpError,
            onChanged: (_) => setState(() {}),
          ),
          const SizedBox(height: FieldSpace.s3),
          Align(
            alignment: AlignmentDirectional.centerStart,
            child: FieldButton.tertiary(label: context.ui(ForgotText.resendOtp), onPressed: loading ? null : _resend),
          ),
        ];
      case _Step.password:
        return [
          AutofillGroup(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                FieldInput(
                  label: context.ui(ForgotText.newPassword),
                  required: true,
                  controller: _pass,
                  placeholder: context.ui(ForgotText.newPasswordPlaceholder),
                  obscureText: !_showPass,
                  textInputAction: TextInputAction.next,
                  autofillHints: const [AutofillHints.newPassword],
                  onSubmitted: (_) => _confirmFocus.requestFocus(),
                  endIcon: _showPass ? FieldIcons.eyeOff : FieldIcons.eye,
                  endIconLabel: context.ui(_showPass ? ShellText.hidePassword : ShellText.showPassword),
                  onEndIcon: () => setState(() => _showPass = !_showPass),
                  error: _passError,
                ),
                const SizedBox(height: FieldSpace.s4),
                FieldInput(
                  label: context.ui(ForgotText.confirmPassword),
                  required: true,
                  controller: _confirm,
                  focusNode: _confirmFocus,
                  placeholder: context.ui(ForgotText.confirmPasswordPlaceholder),
                  obscureText: !_showConfirm,
                  textInputAction: TextInputAction.done,
                  autofillHints: const [AutofillHints.newPassword],
                  onSubmitted: (_) => _submit(),
                  endIcon: _showConfirm ? FieldIcons.eyeOff : FieldIcons.eye,
                  endIconLabel: context.ui(_showConfirm ? ShellText.hidePassword : ShellText.showPassword),
                  onEndIcon: () => setState(() => _showConfirm = !_showConfirm),
                  error: _confirmError,
                ),
              ],
            ),
          ),
        ];
    }
  }

  Widget _button(BuildContext context, bool loading) {
    final (label, busy) = switch (_step) {
      _Step.phone => (ForgotText.sendOtp, ForgotText.sending),
      _Step.otp => (ForgotText.verify, ForgotText.verify),
      _Step.password => (ForgotText.savePassword, ForgotText.saving),
    };
    final working = loading && !_resending;
    return FieldButton(
      label: context.ui(working ? busy : label),
      size: FieldButtonSize.md,
      fullWidth: true,
      processing: working,
      onPressed: _valid && !loading ? _submit : null,
    );
  }
}
