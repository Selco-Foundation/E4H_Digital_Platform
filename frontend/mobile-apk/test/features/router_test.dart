import 'package:flutter_test/flutter_test.dart';

import '../../lib/router/app_router.dart';

/// X1: the app only routes to the new UI. Old pages and their routes were
/// removed; this keeps them from coming back. (`Redirect#` entries are
/// auto_route's redirects to the initial routes.)
void main() {
  List<String> names(Iterable<AutoRoute> routes) => [
    for (final r in routes) ...[
      r.name,
      ...names(r.children?.routes ?? const []),
    ],
  ];

  test('every route is a new-UI screen or one of the two wrappers', () {
    final all = names(AppRouter().routes);
    const wrappers = {
      UnauthenticatedRouteWrapper.name,
      AuthenticatedRouteWrapper.name,
    };
    expect(
      all.where((n) => !wrappers.contains(n) && !n.startsWith('Field') && !n.startsWith('Redirect#')),
      isEmpty,
    );
  });

  test('logged out starts on splash, logged in starts on Home', () {
    final top = AppRouter().routes;
    String initial(String wrapper) =>
        top
            .singleWhere((r) => r.name == wrapper)
            .children!
            .routes
            .singleWhere((r) => r.initial)
            .name;
    expect(initial(UnauthenticatedRouteWrapper.name), FieldSplashRoute.name);
    expect(initial(AuthenticatedRouteWrapper.name), FieldHomeRoute.name);
  });
}
