import 'package:field_ui/field_ui.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  testWidgets('hub counts done steps and routes taps', (tester) async {
    var opened = <String>[];
    var lockedTaps = 0;
    FieldReportStep step(String t, FieldReportStepState s) =>
        FieldReportStep(title: t, subtitle: 'sub $t', state: s, stateLabel: s.name, onTap: () => opened.add(t));
    await tester.pumpWidget(MaterialApp(
      home: FieldReportHubScreen(
        header: const SizedBox(),
        title: 'Installations',
        name: 'Ramesh',
        subtitle: 'Solar system',
        notice: 'Saved on this phone',
        progressCaption: '2 of 4 steps done',
        onLockedTap: () => lockedTaps++,
        steps: [
          step('Batteries', FieldReportStepState.done),
          step('Panels', FieldReportStepState.done),
          step('Photos', FieldReportStepState.inProgress),
          step('Send', FieldReportStepState.locked),
        ],
      ),
    ));
    expect(find.text('50%'), findsOneWidget);
    expect(find.text('Saved on this phone'), findsOneWidget);
    await tester.tap(find.text('Photos'));
    await tester.tap(find.text('Send'));
    expect(opened, ['Photos']);
    expect(lockedTaps, 1);
  });
}
