import 'package:field_ui/field_ui.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../blocs/app_init/app_init.dart';
import '../../blocs/user_type/user_type.dart';
import '../../router/app_router.dart';
import '../../utils/utils.dart';
import '../i18n/shell_text.dart';
import '../i18n/ui_text.dart';
import 'user_modules.dart';

enum AppNavTab { home, installations, amc }

/// Bottom bar shared by the new pages. Tabs the user has no role for are
/// hidden. [selected] null (Help, Privacy, Terms) highlights no tab.
Widget appBottomNav(BuildContext context, AppNavTab? selected) {
  final m = UserModules.of(context);
  return FieldBottomNav<AppNavTab?>(
    items: [
      FieldNavItem(value: AppNavTab.home, label: context.ui(HomeText.navHome), icon: FieldIcons.home),
      if (m.installation != null)
        FieldNavItem(
          value: AppNavTab.installations,
          label: context.ui(HomeText.navInstallations),
          icon: FieldIcons.wrench,
        ),
      if (m.amc) FieldNavItem(value: AppNavTab.amc, label: context.ui(HomeText.navAmc), icon: FieldIcons.cogs),
    ],
    value: selected,
    onChanged: (v) {
      if (v == selected) return;
      switch (v) {
        case null:
          return;
        case AppNavTab.home:
          context.router.navigate(const FieldHomeRoute());
        case AppNavTab.installations:
          openInstallationsList(context);
        case AppNavTab.amc:
          openAmcModule(context);
      }
    },
  );
}

/// Opens the new Installations list on [tab] (index into its tabs).
///
/// [fresh]: used after a report is sent or put aside. Rebuilds the stack as
/// Home → list, so the list loads anew (the sent report has left New Report)
/// and Back never returns to the finished report's screens.
Future<void> openInstallationsList(BuildContext context, {String? tab, bool fresh = false}) {
  final m = UserModules.of(context);
  final type = m.installation ?? USER_TYPES.FIELD_STAFF;
  context.read<UserTypeBloc>().add(UserTypeEvent.typeSelected(type.name.toLowerCase()));
  context.read<AppInitialization>().invalidateModule(MdmsModule.installation);
  final list = FieldInstallationsRoute(initialTab: tab);
  if (fresh) return context.router.replaceAll([const FieldHomeRoute(), list]);
  return context.router.navigate(list);
}

/// Opens the new AMC list (A1) on [tab] (an AmcTab name).
/// [fresh]: as for [openInstallationsList], after a visit is sent.
Future<void> openAmcModule(BuildContext context, {String? tab, bool fresh = false}) {
  context.read<UserTypeBloc>().add(UserTypeEvent.typeSelected(USER_TYPES.AMC.name.toLowerCase()));
  context.read<AppInitialization>().invalidateModule(MdmsModule.amc);
  final list = FieldAmcRoute(initialTab: tab);
  if (fresh) return context.router.replaceAll([const FieldHomeRoute(), list]);
  return context.router.navigate(list);
}
