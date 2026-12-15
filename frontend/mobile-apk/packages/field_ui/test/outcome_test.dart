import 'package:field_ui/field_ui.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  testWidgets('outcome view: ring, timeline, info card and two buttons', (tester) async {
    var tapped = '';
    await tester.pumpWidget(MaterialApp(
      home: Scaffold(
        body: SingleChildScrollView(
          child: FieldOutcomeView(
            top: const FieldProgressRing(value: 0.4, label: '40%'),
            title: 'Sending report',
            message: 'Keep the app open.',
            detail: 'No network',
            content: const [
              FieldTimeline(items: [
                FieldTimelineItem(state: FieldTimelineState.done, title: 'Report details', subtitle: 'Sent'),
                FieldTimelineItem(state: FieldTimelineState.now, title: 'Photos', subtitle: 'Sending'),
                FieldTimelineItem(state: FieldTimelineState.waiting, title: 'Final check', subtitle: 'Waiting'),
              ]),
              FieldInstallationInfo(name: 'Anganwadi Kendra', place: 'Tumkur, Gubbi', details: [('State:', 'Karnataka')]),
            ],
            actions: [
              FieldButton.secondary(label: 'Submit later', onPressed: () => tapped = 'later'),
              FieldButton(label: 'Try again', onPressed: () => tapped = 'retry'),
            ],
          ),
        ),
      ),
    ));
    for (final text in ['40%', 'Sending report', 'No network', 'Photos', 'Anganwadi Kendra', 'Karnataka']) {
      expect(find.text(text), findsOneWidget);
    }
    await tester.tap(find.text('Try again'));
    expect(tapped, 'retry');
    expect(tester.takeException(), isNull);
  });

  testWidgets('result icon renders both tones', (tester) async {
    await tester.pumpWidget(const MaterialApp(home: Row(children: [FieldResultIcon(), FieldResultIcon(success: false)])));
    expect(find.byType(FieldResultIcon), findsNWidgets(2));
  });
}
