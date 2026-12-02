import '../blocs/user_type/user_type.dart';
import '../router/app_router.dart';
import 'role_login_resolver.dart';
import 'utils.dart';

/// Routes (inside the authenticated wrapper) of the home screen these roles
/// lead to: role selection when several modules are open, otherwise that
/// module's home. Also records the module in [userTypeBloc]. Shared by the
/// drawer's Home item and the live role-update flow.
List<PageRouteInfo> moduleHomeRoutes(
  Iterable<String?> roleCodes,
  UserTypeBloc userTypeBloc,
) {
  final resolution = RoleLoginResolver.resolveRoleCodes(roleCodes);

  if (resolution.requiresSelection) {
    return const [RoleSelectionRoute()];
  }

  final userType = resolution.directUserType ?? USER_TYPES.FIELD_STAFF;
  userTypeBloc.add(UserTypeEvent.typeSelected(userType.name.toLowerCase()));

  if (userType == USER_TYPES.AMC) return const [AmcHomeRoute()];
  if (userType == USER_TYPES.ASSESSOR) return const [AssessmentHomeRoute()];
  return const [HomeRoute()];
}
