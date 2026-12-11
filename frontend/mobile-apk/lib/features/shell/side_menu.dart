import 'package:field_ui/field_ui.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../blocs/auth/authbloc.dart';
import '../../blocs/user_type/user_type.dart';
import '../../router/app_router.dart';
import '../../utils/utils.dart';
import '../../widgets/privacy_policy/policy_dialog_launcher.dart';
import '../i18n/shell_text.dart';
import '../i18n/ui_text.dart';
import 'user_modules.dart';

/// Opens the new side menu (Help, Privacy, Terms, log out).
Future<void> openSideMenu(BuildContext context) {
  final name = context.read<AuthBloc>().state.maybeWhen(
    authenticated: (_, __, user) => user?.name ?? user?.userName ?? '',
    orElse: () => '',
  );
  final modules = UserModules.of(context);
  return showFieldSideNav(
    context,
    builder: (menuContext) {
      void close() => Navigator.of(menuContext).pop();
      return FieldSideNav(
        userName: name,
        logoutLabel: context.ui(ShellText.logout),
        onLogout: () {
          close();
          confirmLogout(context);
        },
        items: [
          FieldSideNavItem(
            icon: FieldIcons.help,
            label: context.ui(ShellText.help),
            onTap: () {
              close();
              showComingSoon(context); // P12 builds the Help Section.
            },
          ),
          FieldSideNavItem(
            icon: FieldIcons.lock,
            label: context.ui(ShellText.privacy),
            onTap: () {
              close();
              showPrivacyPolicy(context);
            },
          ),
          FieldSideNavItem(
            icon: FieldIcons.file,
            label: context.ui(ShellText.terms),
            onTap: () {
              close();
              showTermsAndConditions(context);
            },
          ),
          if (modules.assessment)
            FieldSideNavItem(
              icon: FieldIcons.clipboardList,
              label: context.ui(ShellText.assessment),
              onTap: () {
                close();
                context.read<UserTypeBloc>().add(UserTypeEvent.typeSelected(USER_TYPES.ASSESSOR.name.toLowerCase()));
                context.router.push(const AssessmentHomeRoute());
              },
            ),
        ],
      );
    },
  );
}

/// "Log out?" confirmation, then sign out and return to login.
Future<void> confirmLogout(BuildContext context) async {
  final ok = await showFieldModal<bool>(
    context,
    builder:
        (dialogContext) => FieldModal(
          icon: FieldModalIcon.warning,
          iconName: FieldIcons.logOut,
          title: context.ui(ShellText.logoutTitle),
          body: context.ui(ShellText.logoutBody),
          actions: [
            FieldButton.secondary(
              label: context.ui(ShellText.cancel),
              onPressed: () => Navigator.of(dialogContext).pop(false),
            ),
            FieldButton(label: context.ui(ShellText.logout), onPressed: () => Navigator.of(dialogContext).pop(true)),
          ],
        ),
  );
  if (ok != true || !context.mounted) return;
  context.read<AuthBloc>().add(const AuthEvent.logout());
  context.router.root.replaceAll([
    const UnauthenticatedRouteWrapper(children: [FieldLoginRoute()]),
  ]);
}

/// Placeholder for screens of the new UI that later parts build.
void showComingSoon(BuildContext context) =>
    showFieldToast(context, title: context.ui(ShellText.comingSoon), body: context.ui(ShellText.comingSoonBody));
