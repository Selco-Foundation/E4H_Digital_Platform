import 'dart:async';

import 'package:field_ui/field_ui.dart';
import 'package:flutter/gestures.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../blocs/auth/authbloc.dart';
import '../../data/app_shared_preferences.dart';
import '../../data/secure_storage/secureStore.dart';
import '../../router/app_router.dart';
import '../../utils/app_logger.dart';
import '../../utils/extensions.dart';
import '../../utils/i18_key_constants.dart' as i18;
import '../../widgets/privacy_policy/policy_dialog_launcher.dart';
import '../i18n/shell_text.dart';
import '../i18n/ui_text.dart';
import 'app_languages.dart';
import 'post_login.dart';

const _rememberedUserKey = 'newUiRememberedUserId';

/// New login. Keeps the old page's rules: privacy consent until accepted
/// once, Forgot password, and auto-forward when a session already exists.
@RoutePage(name: 'FieldLoginRoute')
class FieldLoginPage extends StatefulWidget {
  const FieldLoginPage({super.key});

  @override
  State<FieldLoginPage> createState() => _FieldLoginPageState();
}

class _FieldLoginPageState extends State<FieldLoginPage> {
  bool _navigating = false;
  bool _consentLoading = true;
  bool _consentAccepted = false;
  bool _consentTicked = false;
  bool _persistConsent = false;
  bool _remember = false;
  String? _typedUser;
  String? _serverError;
  late final String? _rememberedUser = AppSharedPreferences().sharedPreferences.getString(_rememberedUserKey);

  @override
  void initState() {
    super.initState();
    unawaited(_loadConsent());
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) unawaited(_onAuth(context.read<AuthBloc>().state));
    });
  }

  Future<void> _loadConsent() async {
    var accepted = false;
    try {
      accepted = await SecureStore().hasAcceptedLoginConsent();
    } catch (e, st) {
      AppLogger.instance.error(title: 'Login consent read failed', message: e.toString(), stackTrace: st);
    }
    if (!mounted) return;
    setState(() {
      _consentAccepted = accepted;
      _consentLoading = false;
    });
  }

  Future<void> _onAuth(AuthState state) async {
    await state.whenOrNull(
      error: (message) async {
        _persistConsent = false;
        setState(() => _serverError = message);
      },
      authenticated: (_, __, user) async {
        if (_navigating) return;
        _navigating = true;
        if (_persistConsent && !_consentAccepted) {
          try {
            await SecureStore().setLoginConsentAccepted();
          } catch (e, st) {
            AppLogger.instance.error(title: 'Login consent write failed', message: e.toString(), stackTrace: st);
          }
        }
        // Only a login typed on this screen changes the remembered ID.
        final typed = _typedUser;
        if (typed != null) {
          final prefs = AppSharedPreferences().sharedPreferences;
          _remember ? await prefs.setString(_rememberedUserKey, typed) : await prefs.remove(_rememberedUserKey);
        }
        if (!mounted) return;
        goHomeAfterLogin(context, user);
      },
    );
  }

  String _errorText(String message) {
    final t = context.translate(message);
    // Bad credentials come back as a generic key; show the design's line.
    return t == message || message.toLowerCase().contains('invalid') ? context.ui(ShellText.wrongCredentials) : t;
  }

  @override
  Widget build(BuildContext context) {
    final needsConsent = !_consentLoading && !_consentAccepted;
    return BlocConsumer<AuthBloc, AuthState>(
      listener: (context, state) => unawaited(_onAuth(state)),
      builder:
          (context, state) => FieldLoginScreen(
            strings: FieldLoginStrings(
              title: context.ui(ShellText.loginTitle),
              subtitle: context.ui(ShellText.loginSubtitle),
              userIdLabel: context.ui(ShellText.userIdLabel),
              userIdPlaceholder: context.ui(ShellText.userIdPlaceholder),
              userIdRequired: context.ui(ShellText.userIdRequired),
              passwordLabel: context.ui(ShellText.passwordLabel),
              passwordPlaceholder: context.ui(ShellText.passwordPlaceholder),
              passwordRequired: context.ui(ShellText.passwordRequired),
              showPassword: context.ui(ShellText.showPassword),
              hidePassword: context.ui(ShellText.hidePassword),
              rememberMe: context.ui(ShellText.rememberMe),
              login: context.ui(ShellText.login),
              loggingIn: context.ui(ShellText.loggingIn),
              changeLanguage: context.ui(ShellText.changeLanguage),
              forgotPassword: context.ui(ShellText.forgotPassword),
              // Help line returns when the Help Section exists (P12).
            ),
            initialUserId: _rememberedUser,
            initialRemember: _rememberedUser != null,
            loading: state.maybeWhen(loading: () => true, orElse: () => false),
            serverError: _serverError == null ? null : _errorText(_serverError!),
            onEdited: () {
              if (_serverError != null) setState(() => _serverError = null);
            },
            canSubmit: !_consentLoading && (_consentAccepted || _consentTicked),
            consent:
                needsConsent
                    ? _Consent(value: _consentTicked, onChanged: (v) => setState(() => _consentTicked = v))
                    : null,
            onForgotPassword: () => context.router.push(const ForgotPasswordRoute()),
            languages: appLanguages(context),
            currentLanguage: currentLanguage(context),
            onLanguageChanged: (code) => switchLanguage(context, code),
            onSubmit: (userId, password, remember) {
              _remember = remember;
              _typedUser = userId;
              _persistConsent = !_consentAccepted && _consentTicked;
              setState(() => _serverError = null);
              context.read<AuthBloc>().add(AuthEvent.login(username: userId, password: password.trim()));
            },
          ),
    );
  }
}

/// "I agree to the Privacy Policy and Terms" (old login rule, kept).
class _Consent extends StatefulWidget {
  const _Consent({required this.value, required this.onChanged});

  final bool value;
  final ValueChanged<bool> onChanged;

  @override
  State<_Consent> createState() => _ConsentState();
}

class _ConsentState extends State<_Consent> {
  late final _privacy = TapGestureRecognizer()..onTap = () => showPrivacyPolicy(context);
  late final _terms = TapGestureRecognizer()..onTap = () => showTermsAndConditions(context);

  @override
  void dispose() {
    _privacy.dispose();
    _terms.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final link = FieldText.body10.copyWith(color: FieldColors.primary600, decoration: TextDecoration.underline);
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Padding(
          padding: const EdgeInsets.only(top: 2),
          child: FieldCheckbox(value: widget.value, onChanged: widget.onChanged, dense: true),
        ),
        const SizedBox(width: FieldSpace.s2),
        Expanded(
          child: Text.rich(
            TextSpan(
              style: FieldText.body10,
              children: [
                TextSpan(text: '${context.translate(i18.login.consentPrefix)} '),
                TextSpan(text: context.translate(i18.login.privacyPolicy), style: link, recognizer: _privacy),
                TextSpan(text: ' ${context.translate(i18.login.consentConnector)} '),
                TextSpan(text: context.translate(i18.login.termsAndConditions), style: link, recognizer: _terms),
              ],
            ),
          ),
        ),
      ],
    );
  }
}
