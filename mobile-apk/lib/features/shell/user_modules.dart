import 'package:flutter/widgets.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../blocs/auth/authbloc.dart';
import '../../model/response/responsemodel.dart';
import '../../utils/role_login_resolver.dart';
import '../../utils/utils.dart';

/// What the signed-in user can open in the new UI.
class UserModules {
  const UserModules({this.installation, this.amc = false, this.assessment = false});

  /// FIELD_STAFF or SUPERVISOR when the user has an installation role.
  final USER_TYPES? installation;
  final bool amc;

  /// Not in the new design; reached from the side menu (old screens).
  final bool assessment;

  bool get both => installation != null && amc;

  /// Only assessment: the new home has nothing for this user.
  bool get assessmentOnly => installation == null && !amc && assessment;

  static UserModules fromRoles(List<Roles> roles) {
    final codes = roles.map((r) => r.code).whereType<String>().toSet();
    final installation =
        codes.contains(installationReportPartBEditorRoleCode)
            ? USER_TYPES.SUPERVISOR
            : codes.contains(installationReportPartAEditorRoleCode)
            ? USER_TYPES.FIELD_STAFF
            : null;
    final amc = codes.contains(amcFieldStaffRoleCode);
    final assessment = codes.contains(assessorRoleCode) || codes.contains(fieldPocRoleCode);
    // Same default as the old login: no known role -> field staff.
    if (installation == null && !amc && !assessment) {
      return const UserModules(installation: USER_TYPES.FIELD_STAFF);
    }
    return UserModules(installation: installation, amc: amc, assessment: assessment);
  }

  static UserModules of(BuildContext context) => fromRoles(
    context.read<AuthBloc>().state.maybeWhen(
      authenticated: (_, __, user) => user?.roles ?? const [],
      orElse: () => const [],
    ),
  );
}
