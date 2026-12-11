import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../components/buttons.dart';
import '../components/inputs.dart';
import '../components/navigation.dart';
import '../components/pressable.dart';
import '../components/selection.dart';
import '../foundation/colors.dart';
import '../foundation/dimens.dart';
import '../foundation/icons.dart';
import '../foundation/theme.dart';
import '../foundation/typography.dart';

/// Every text on the login screen, already translated.
class FieldLoginStrings {
  const FieldLoginStrings({
    required this.title,
    required this.subtitle,
    required this.userIdLabel,
    required this.userIdPlaceholder,
    required this.userIdRequired,
    required this.passwordLabel,
    required this.passwordPlaceholder,
    required this.passwordRequired,
    required this.showPassword,
    required this.hidePassword,
    required this.rememberMe,
    required this.login,
    required this.loggingIn,
    required this.changeLanguage,
    this.helpPrefix,
    this.helpLink,
    this.forgotPassword,
  });

  final String title;
  final String subtitle;
  final String userIdLabel;
  final String userIdPlaceholder;
  final String userIdRequired;
  final String passwordLabel;
  final String passwordPlaceholder;
  final String passwordRequired;
  final String showPassword;
  final String hidePassword;
  final String rememberMe;
  final String login;
  final String loggingIn;
  final String changeLanguage;

  /// "Trouble logging in?" + link "Visit the Help Section".
  final String? helpPrefix;
  final String? helpLink;
  final String? forgotPassword;
}

/// Login: hero photo with the white mark and language switch, then the form.
class FieldLoginScreen extends StatefulWidget {
  const FieldLoginScreen({
    super.key,
    required this.strings,
    required this.onSubmit,
    this.loading = false,
    this.serverError,
    this.onEdited,
    this.initialUserId,
    this.initialRemember = false,
    this.canSubmit = true,
    this.consent,
    this.onHelp,
    this.onForgotPassword,
    this.languages,
    this.currentLanguage,
    this.onLanguageChanged,
  });

  final FieldLoginStrings strings;

  /// (userId trimmed, password, remember me)
  final void Function(String userId, String password, bool remember) onSubmit;
  final bool loading;

  /// Shown under the password with both fields red ("Wrong user ID or password").
  final String? serverError;

  /// Called on typing, so the app can clear [serverError].
  final VoidCallback? onEdited;
  final String? initialUserId;
  final bool initialRemember;

  /// Extra condition for the Log in button (e.g. consent accepted).
  final bool canSubmit;

  /// Shown under "Remember me" (e.g. the privacy consent checkbox).
  final Widget? consent;
  final VoidCallback? onHelp;
  final VoidCallback? onForgotPassword;
  final List<FieldLanguage>? languages;
  final String? currentLanguage;
  final ValueChanged<String>? onLanguageChanged;

  @override
  State<FieldLoginScreen> createState() => _FieldLoginScreenState();
}

class _FieldLoginScreenState extends State<FieldLoginScreen> {
  late final _user = TextEditingController(text: widget.initialUserId);
  final _pass = TextEditingController();
  final _passFocus = FocusNode();
  late bool _remember = widget.initialRemember;
  bool _show = false;
  bool _userTouched = false;
  bool _passTouched = false;

  @override
  void initState() {
    super.initState();
    _user.addListener(_changed);
    _pass.addListener(_changed);
  }

  void _changed() {
    widget.onEdited?.call();
    setState(() {});
  }

  @override
  void dispose() {
    _user.dispose();
    _pass.dispose();
    _passFocus.dispose();
    super.dispose();
  }

  bool get _filled => _user.text.trim().isNotEmpty && _pass.text.isNotEmpty;

  void _submit() {
    setState(() {
      _userTouched = true;
      _passTouched = true;
    });
    if (!_filled || !widget.canSubmit || widget.loading) return;
    FocusManager.instance.primaryFocus?.unfocus();
    widget.onSubmit(_user.text.trim(), _pass.text, _remember);
  }

  @override
  Widget build(BuildContext context) {
    final s = widget.strings;
    final brand = FieldBrandScope.maybeOf(context);
    final top = MediaQuery.paddingOf(context).top;
    final uErr = _userTouched && _user.text.trim().isEmpty;
    final pErr = _passTouched && _pass.text.isEmpty;
    final bad = widget.serverError != null;

    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: SystemUiOverlayStyle.light.copyWith(
        statusBarColor: const Color(0x00000000),
      ),
      child: Scaffold(
        backgroundColor: FieldColors.surface,
        body: SingleChildScrollView(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              SizedBox(
                height: 350 + top * 0.5,
                child: Stack(
                  fit: StackFit.expand,
                  children: [
                    if (brand?.loginHero != null)
                      ExcludeSemantics(child: brand!.loginHero!),
                    PositionedDirectional(
                      top: top + FieldSpace.s5,
                      start: FieldSpace.s6,
                      child: Semantics(
                        label: brand?.appName,
                        image: true,
                        child: ExcludeSemantics(
                          child: SizedBox(
                            height: 40,
                            child: brand?.loginLogo ?? brand?.logoMarkOnDark,
                          ),
                        ),
                      ),
                    ),
                    if (widget.languages != null &&
                        widget.onLanguageChanged != null)
                      PositionedDirectional(
                        end: FieldSpace.s6,
                        bottom: 29,
                        child: Builder(
                          builder:
                              (btnContext) => _LanguageSwitch(
                                label: s.changeLanguage,
                                onTap: () async {
                                  final code = await showFieldLanguageMenu(
                                    btnContext,
                                    languages: widget.languages!,
                                    selected: widget.currentLanguage,
                                  );
                                  if (code != null &&
                                      code != widget.currentLanguage) {
                                    widget.onLanguageChanged!(code);
                                  }
                                },
                              ),
                        ),
                      ),
                  ],
                ),
              ),
              Padding(
                padding: const EdgeInsets.fromLTRB(
                  FieldSpace.s6,
                  30,
                  FieldSpace.s6,
                  FieldSpace.s6,
                ),
                child: AutofillGroup(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Semantics(
                        header: true,
                        child: Text(
                          s.title,
                          style: FieldText.h6.copyWith(height: 32 / 24),
                        ),
                      ),
                      const SizedBox(height: 5),
                      Text(
                        s.subtitle,
                        style: FieldText.body9.copyWith(
                          color: FieldColors.textSecondary,
                        ),
                      ),
                      const SizedBox(height: FieldSpace.s5),
                      FieldInput(
                        label: s.userIdLabel,
                        required: true,
                        controller: _user,
                        placeholder: s.userIdPlaceholder,
                        textInputAction: TextInputAction.next,
                        autofillHints: const [AutofillHints.username],
                        onSubmitted: (_) => _passFocus.requestFocus(),
                        error: uErr ? s.userIdRequired : (bad ? '' : null),
                      ),
                      const SizedBox(height: FieldSpace.s4),
                      FieldInput(
                        label: s.passwordLabel,
                        required: true,
                        controller: _pass,
                        focusNode: _passFocus,
                        placeholder: s.passwordPlaceholder,
                        obscureText: !_show,
                        textInputAction: TextInputAction.done,
                        autofillHints: const [AutofillHints.password],
                        onSubmitted: (_) => _submit(),
                        endIcon: FieldIcons.eye,
                        endIconLabel: _show ? s.hidePassword : s.showPassword,
                        onEndIcon: () => setState(() => _show = !_show),
                        error: pErr ? s.passwordRequired : widget.serverError,
                      ),
                      if (s.forgotPassword != null &&
                          widget.onForgotPassword != null)
                        Align(
                          alignment: AlignmentDirectional.centerEnd,
                          child: FieldButton.tertiary(
                            label: s.forgotPassword!,
                            onPressed: widget.onForgotPassword,
                          ),
                        )
                      else
                        const SizedBox(height: FieldSpace.s3),
                      FieldCheckbox(
                        value: _remember,
                        label: s.rememberMe,
                        onChanged: (v) => setState(() => _remember = v),
                      ),
                      if (widget.consent != null) widget.consent!,
                      const SizedBox(height: FieldSpace.s4),
                      FieldButton(
                        label: widget.loading ? s.loggingIn : s.login,
                        size: FieldButtonSize.md,
                        fullWidth: true,
                        processing: widget.loading,
                        onPressed: _filled && widget.canSubmit ? _submit : null,
                      ),
                      if (s.helpPrefix != null &&
                          s.helpLink != null &&
                          widget.onHelp != null) ...[
                        const SizedBox(height: 49),
                        Wrap(
                          alignment: WrapAlignment.center,
                          crossAxisAlignment: WrapCrossAlignment.center,
                          children: [
                            Text(
                              '${s.helpPrefix!} ',
                              style: FieldText.captionMedium,
                            ),
                            FieldPressable(
                              onTap: widget.onHelp,
                              semanticLabel: s.helpLink,
                              builder:
                                  (_, pressed) => Text(
                                    s.helpLink!,
                                    style: FieldText.captionMedium.copyWith(
                                      color:
                                          pressed
                                              ? FieldColors.primary800
                                              : FieldColors.primary600,
                                      decoration:
                                          pressed
                                              ? TextDecoration.underline
                                              : null,
                                    ),
                                  ),
                            ),
                          ],
                        ),
                      ],
                    ],
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// The 24px outlined 文A | ˅ button on the login photo.
class _LanguageSwitch extends StatelessWidget {
  const _LanguageSwitch({required this.label, required this.onTap});

  final String label;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return FieldPressable(
      onTap: onTap,
      semanticLabel: label,
      builder:
          (context, pressed) => Container(
            height: 24,
            padding: const EdgeInsets.symmetric(horizontal: 6),
            decoration: BoxDecoration(
              color: pressed ? FieldColors.primary50 : FieldColors.surface,
              border: Border.all(color: FieldColors.primary500),
              borderRadius: BorderRadius.circular(FieldRadius.xs),
            ),
            child: const Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                FieldIcon(
                  FieldIcons.translate,
                  size: 14,
                  color: FieldColors.primary500,
                ),
                SizedBox(width: 6),
                SizedBox(
                  height: 14,
                  child: VerticalDivider(
                    width: 1,
                    thickness: 1,
                    color: FieldColors.neutral300,
                  ),
                ),
                SizedBox(width: 6),
                FieldIcon(
                  FieldIcons.chevronDown,
                  size: 12,
                  color: FieldColors.primary500,
                ),
              ],
            ),
          ),
    );
  }
}
