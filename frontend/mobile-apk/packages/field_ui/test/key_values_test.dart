import 'package:field_ui/field_ui.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  testWidgets('a long label wraps and leaves the value half the row', (tester) async {
    tester.view.physicalSize = const Size(400, 800);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(
      const MaterialApp(
        home: Scaffold(
          body: SizedBox(
            width: 400,
            child: FieldKeyValues([
              ('If yes, did you notify health staff or CRM to raise a ticket and was it closed?', 'NO'),
              ('Service Person (Remarks)', 'tanmay'),
            ]),
          ),
        ),
      ),
    );
    expect(tester.getSize(find.text('tanmay')).width, greaterThan(150));
    expect(tester.getSize(find.text('NO')).width, greaterThan(150));
    expect(tester.getTopLeft(find.text('NO')).dx, lessThanOrEqualTo(200));
  });
}
