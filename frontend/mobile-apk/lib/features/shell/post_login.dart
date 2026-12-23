import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../blocs/user_type/user_type.dart';
import '../../model/response/responsemodel.dart';
import '../../router/app_router.dart';
import '../../utils/background_service.dart';
import '../../utils/utils.dart';
import 'policy_document.dart';
import 'user_modules.dart';

/// Opens the right home after a login or a saved session. Replaces the old
/// role-selection screen: the new home shows Installation and AMC together.
void goHomeAfterLogin(BuildContext context, UserRequest? user) {
  // Asked here, not at app start, so it never shows before login.
  unawaited(ensureAndroidNotificationPermission());
  // Saves Privacy Policy and Terms of Use on the phone while logged in:
  // UAT refuses them without a login token, so the login screen's links can
  // only show this saved copy.
  final policies = PolicyDocumentStore();
  for (final kind in PolicyKind.values) {
    unawaited(policies.load(kind).then((_) {}, onError: (_) {}));
  }
  final modules = UserModules.fromRoles(user?.roles ?? const []);
  if (modules.assessmentOnly) {
    context.read<UserTypeBloc>().add(UserTypeEvent.typeSelected(USER_TYPES.ASSESSOR.name.toLowerCase()));
    context.router.replace(AuthenticatedRouteWrapper(children: [FieldAssessmentRoute()]));
    return;
  }
  final type = modules.installation ?? USER_TYPES.AMC;
  context.read<UserTypeBloc>().add(UserTypeEvent.typeSelected(type.name.toLowerCase()));
  context.router.replace(const AuthenticatedRouteWrapper(children: [FieldHomeRoute()]));
}
