import 'package:go_router/go_router.dart';

import '../../features/start/start_page.dart';

/// Route paths. Add one constant per screen; never build paths inline.
abstract final class AppRoutes {
  static const start = '/';
}

/// Auth and role guards are added in M5 through [GoRouter.redirect].
GoRouter createRouter() => GoRouter(
  initialLocation: AppRoutes.start,
  routes: [
    GoRoute(
      path: AppRoutes.start,
      builder: (context, state) => const StartPage(),
    ),
  ],
);
