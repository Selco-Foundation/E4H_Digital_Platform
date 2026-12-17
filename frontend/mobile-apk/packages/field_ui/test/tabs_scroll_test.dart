import 'package:field_ui/field_ui.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  // Short names: the test font draws every letter as a 14px block, and each
  // tab must fit on the strip to be checked as fully visible.
  const labels = ['New', 'Review', 'Done', 'Pending', 'Sent', 'Back'];

  Widget strip(String value) => MaterialApp(
        home: Scaffold(
          body: Center(
            child: SizedBox(
              width: 200,
              child: FieldTabs<String>(
                items: [for (final l in labels) FieldTabItem(value: l, label: l, count: 12)],
                value: value,
                onChanged: (_) {},
              ),
            ),
          ),
        ),
      );

  ScrollPosition position(WidgetTester tester) =>
      tester.state<ScrollableState>(find.byType(Scrollable)).position;

  bool fullyVisible(WidgetTester tester, String label) {
    final tab = tester.getRect(find.text('$label (12)'));
    final strip = tester.getRect(find.byType(SingleChildScrollView));
    return tab.left >= strip.left - 0.5 && tab.right <= strip.right + 0.5;
  }

  testWidgets('selecting an off-screen tab scrolls the strip to it, and back', (tester) async {
    await tester.pumpWidget(strip('New'));
    await tester.pumpAndSettle();
    expect(position(tester).pixels, 0);
    expect(fullyVisible(tester, 'Back'), isFalse);

    // As when the list below is swiped to the last tab.
    await tester.pumpWidget(strip('Back'));
    await tester.pumpAndSettle();
    expect(position(tester).pixels, greaterThan(0));
    expect(fullyVisible(tester, 'Back'), isTrue);

    await tester.pumpWidget(strip('New'));
    await tester.pumpAndSettle();
    expect(position(tester).pixels, 0);
    expect(fullyVisible(tester, 'New'), isTrue);
  });

  testWidgets('a strip opened on a later tab starts scrolled to it', (tester) async {
    await tester.pumpWidget(strip('Pending'));
    await tester.pumpAndSettle();
    expect(fullyVisible(tester, 'Pending'), isTrue);
  });
}
