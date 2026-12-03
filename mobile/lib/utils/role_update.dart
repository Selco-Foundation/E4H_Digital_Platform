import 'package:flutter/foundation.dart';

import '../blocs/user_type/user_type.dart';
import '../model/response/responsemodel.dart';
import 'role_login_resolver.dart';

/// What the app does after the backend changes the logged-in user's roles.
enum RoleUpdateAction {
  /// Roles are the same; nothing to do.
  none,

  /// Roles changed but the user may stay where they are.
  notify,

  /// The module the user is in is no longer allowed; move to a module home.
  leaveModule,

  /// None of this app's roles is left; end the session.
  logout,
}

/// Non-null role codes of [user].
Set<String> roleCodesOf(UserRequest? user) =>
    user?.roles.map((role) => role.code).whereType<String>().toSet() ??
    const <String>{};

/// The module [state] represents, or null when no module has been entered
/// yet (e.g. the user is still on role selection).
RoleSelectionOption? moduleForUserType(UserTypeState state) {
  if (state is UserTypeStaff) return RoleSelectionOption.staff;
  if (state is UserTypeSupervisor) return RoleSelectionOption.supervisor;
  if (state is UserTypeAMC) return RoleSelectionOption.amc;
  if (state is UserTypeAssessor) return RoleSelectionOption.assessment;
  return null;
}

/// Whether [codes] still allow [module]. Checked against the module's own
/// role rather than [RoleLoginResolver.availableModules]: that list shows
/// Part B users only the supervisor module, but a Part A user who also gains
/// Part B can safely finish the staff screen they are on.
bool roleCodesAllowModule(Set<String> codes, RoleSelectionOption module) {
  switch (module) {
    case RoleSelectionOption.staff:
      return codes.contains(installationReportPartAEditorRoleCode);
    case RoleSelectionOption.supervisor:
      return codes.contains(installationReportPartBEditorRoleCode);
    case RoleSelectionOption.amc:
      return codes.contains(amcFieldStaffRoleCode);
    case RoleSelectionOption.assessment:
      return codes.contains(assessorRoleCode) ||
          codes.contains(fieldPocRoleCode);
  }
}

RoleUpdateAction decideRoleUpdateAction({
  required Set<String> previous,
  required Set<String> next,
  required RoleSelectionOption? currentModule,
}) {
  if (setEquals(previous, next)) return RoleUpdateAction.none;
  if (RoleLoginResolver.availableModules(next).isEmpty) {
    return RoleUpdateAction.logout;
  }
  if (currentModule == null || roleCodesAllowModule(next, currentModule)) {
    return RoleUpdateAction.notify;
  }
  return RoleUpdateAction.leaveModule;
}
