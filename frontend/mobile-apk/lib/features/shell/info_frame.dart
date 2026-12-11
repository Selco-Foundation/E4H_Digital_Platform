import 'package:field_ui/field_ui.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../blocs/auth/authbloc.dart';
import '../../router/app_router.dart';
import '../i18n/shell_text.dart';
import '../i18n/ui_text.dart';
import 'app_languages.dart';
import 'bottom_nav.dart';
import 'side_menu.dart';

bool isSignedIn(BuildContext context) =>
    context.read<AuthBloc>().state.maybeWhen(authenticated: (_, __, ___) => true, orElse: () => false);

/// Frame of Help, Privacy and Terms. Signed in: menu and bottom bar.
/// From login (guest): only the logo and language button, as designed.
class InfoPageFrame extends StatelessWidget {
  const InfoPageFrame({super.key, required this.title, required this.body, this.scrollable = true});

  final String title;
  final Widget body;

  /// False when [body] scrolls itself (web page).
  final bool scrollable;

  @override
  Widget build(BuildContext context) {
    final signedIn = isSignedIn(context);
    final heading = FieldPageTitle(
      title,
      onBack: () => context.router.maybePop(),
      backLabel: context.ui(ShellText.back),
    );
    return FieldPageScaffold(
      header: FieldAppHeader(
        onMenu: signedIn ? () => openSideMenu(context) : null,
        menuLabel: context.ui(ShellText.menu),
        languages: appLanguages(context),
        currentLanguage: currentLanguage(context),
        onLanguageChanged: (code) => switchLanguage(context, code),
        languageLabel: context.ui(ShellText.changeLanguage),
      ),
      scrollable: scrollable,
      body: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          heading,
          const SizedBox(height: FieldSpace.s4),
          if (scrollable) body else Expanded(child: body),
        ],
      ),
      bottomNav: signedIn ? appBottomNav(context, null) : null,
    );
  }
}
