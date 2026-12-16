import 'package:field_ui/field_ui.dart';
import 'package:flutter/material.dart';

import '../../router/app_router.dart';
import '../i18n/assessment_text.dart';
import '../i18n/shell_text.dart';
import '../i18n/ui_text.dart';
import '../shell/app_languages.dart';
import '../shell/bottom_nav.dart';
import '../shell/side_menu.dart';
import '../shell/user_modules.dart';

/// S2: the assessment was submitted (old submission success page).
@RoutePage(name: 'FieldAssessmentSentRoute')
class AssessmentSentPage extends StatelessWidget {
  const AssessmentSentPage({super.key, this.facilityName = ''});

  final String facilityName;

  @override
  Widget build(BuildContext context) {
    void back() => context.router.maybePop();
    return PopScope(
      child: FieldPageScaffold(
        header: FieldAppHeader(
          onMenu: () => openSideMenu(context),
          menuLabel: context.ui(ShellText.menu),
          languages: appLanguages(context),
          currentLanguage: currentLanguage(context),
          onLanguageChanged: (code) => switchLanguage(context, code),
          languageLabel: context.ui(ShellText.changeLanguage),
        ),
        bottomNav: UserModules.of(context).assessmentOnly ? null : appBottomNav(context, null),
        body: Padding(
          padding: const EdgeInsets.only(top: FieldSpace.s4),
          child: FieldOutcomeView(
            top: const FieldResultIcon(success: true),
            title: context.ui(AssessmentText.sentTitle),
            message: context.ui(AssessmentText.sentBody),
            content: [if (facilityName.trim().isNotEmpty) FieldInstallationInfo(name: facilityName.trim(), place: '')],
            actions: [FieldButton(label: context.ui(AssessmentText.backToList), fullWidth: true, onPressed: back)],
          ),
        ),
      ),
    );
  }
}
