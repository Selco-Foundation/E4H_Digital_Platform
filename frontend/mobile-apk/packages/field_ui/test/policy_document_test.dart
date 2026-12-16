import 'package:field_ui/field_ui.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  testWidgets('policy document numbers sections and shows every kind of line', (tester) async {
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: SingleChildScrollView(
            child: FieldPolicyDocument(
              sections: [
                FieldPolicySection('Welcome', [
                  const FieldPolicyLine('Intro paragraph.'),
                  const FieldPolicyLine('First point', kind: FieldPolicyLineKind.bullet),
                ]),
                FieldPolicySection('Steps', [
                  const FieldPolicyLine('Do this', kind: FieldPolicyLineKind.step),
                  const FieldPolicyLine(
                    'Then this',
                    kind: FieldPolicyLineKind.step,
                    children: [FieldPolicyLine('Sub point', kind: FieldPolicyLineKind.bullet)],
                  ),
                ]),
              ],
            ),
          ),
        ),
      ),
    );
    expect(find.text('1. Welcome'), findsOneWidget);
    expect(find.text('2. Steps'), findsOneWidget);
    expect(find.text('Intro paragraph.'), findsOneWidget);
    expect(find.text('1.'), findsOneWidget);
    expect(find.text('2.'), findsOneWidget);
    expect(find.text('Sub point'), findsOneWidget);
    expect(find.text('•'), findsNWidgets(2));
  });
}
