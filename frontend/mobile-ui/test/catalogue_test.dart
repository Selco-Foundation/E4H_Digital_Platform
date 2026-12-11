import 'package:e4h_mobile/app.dart';
import 'package:e4h_mobile/core/router/app_router.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  testWidgets('catalogue opens from the start page and renders every section', (
    tester,
  ) async {
    tester.view.physicalSize = const Size(1080, 2340);
    tester.view.devicePixelRatio = 3;
    addTearDown(tester.view.reset);

    final router = createRouter();
    addTearDown(router.dispose);
    await tester.pumpWidget(App(router: router));
    await tester.pumpAndSettle();

    await tester.tap(find.text('Component catalogue'));
    // The catalogue has endless animations (spinner, shimmer), so it never
    // settles: pump fixed frames instead.
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 500));
    expect(find.text('Buttons'), findsOneWidget);

    // Scroll to the end so every section is built at least once.
    await tester.scrollUntilVisible(
      find.text('Icons'),
      600,
      scrollable: find.byType(Scrollable).first,
    );
    await tester.pump(const Duration(milliseconds: 300));
    expect(tester.takeException(), isNull);
    expect(find.text('Icons'), findsOneWidget);
  });
}
