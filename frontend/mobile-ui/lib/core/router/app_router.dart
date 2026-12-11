import 'package:flutter/foundation.dart';
import 'package:go_router/go_router.dart';

import '../../features/catalogue/catalogue_page.dart';
import '../../features/start/start_page.dart';

/// Route paths. Add one constant per screen; never build paths inline.
abstract final class AppRoutes {
  static const start = '/';

  /// Debug builds only.
  static const catalogue = '/catalogue';
}

/// Auth and role guards are added in M5 through [GoRouter.redirect].
GoRouter createRouter() => GoRouter(
  initialLocation: AppRoutes.start,
  routes: [
    GoRoute(
      path: AppRoutes.start,
      builder: (context, state) => const StartPage(),
    ),
    if (kDebugMode)
      GoRoute(
        path: AppRoutes.catalogue,
        builder: (context, state) => const CataloguePage(),
      ),
  ],
);
