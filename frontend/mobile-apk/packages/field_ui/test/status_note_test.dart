import 'package:field_ui/field_ui.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  testWidgets('rejection banner, all-fixed note and reviewer note render', (tester) async {
    await tester.pumpWidget(const MaterialApp(
      home: Scaffold(
        body: Column(children: [
          FieldStatusNote(
            title: 'Rejected on 14 Dec 2026',
            body: 'Battery 2 serial number does not match.',
            hint: 'Fix the steps marked Needs fix, then resubmit.',
          ),
          FieldStatusNote(title: 'All fixes done', body: 'Tap resubmit.', tone: FieldTone.success),
          FieldReviewerNote('Photos are blurry.'),
        ]),
      ),
    ));
    expect(find.text('Rejected on 14 Dec 2026'), findsOneWidget);
    expect(find.text('Fix the steps marked Needs fix, then resubmit.'), findsOneWidget);
    expect(find.text('All fixes done'), findsOneWidget);
    expect(find.textContaining('Photos are blurry.', findRichText: true), findsOneWidget);
    expect(find.textContaining('Reviewer:', findRichText: true), findsOneWidget);
    expect(tester.takeException(), isNull);
  });
}
