import 'package:field_ui/field_ui.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

Widget _app(Widget child) => MaterialApp(home: Scaffold(body: SingleChildScrollView(child: child)));

void main() {
  testWidgets('help card and accordion open one answer at a time', (tester) async {
    await tester.pumpWidget(_app(const FieldHelpCard(
      icon: FieldIcons.help,
      title: 'FAQs',
      body: 'Quick answers',
      children: [
        FieldContactButton(label: 'Toll-free Number:', value: '1800'),
        FieldAccordion(items: [('Q1', 'A1'), ('Q2', 'A2')]),
      ],
    )));
    expect(find.text('FAQs'), findsOneWidget);
    expect(find.text('A1'), findsNothing);

    await tester.tap(find.text('Q1'));
    await tester.pump();
    expect(find.text('A1'), findsOneWidget);

    await tester.tap(find.text('Q2'));
    await tester.pump();
    expect(find.text('A1'), findsNothing);
    expect(find.text('A2'), findsOneWidget);

    await tester.tap(find.text('Q2'));
    await tester.pump();
    expect(find.text('A2'), findsNothing);
    expect(tester.takeException(), isNull);
  });

  testWidgets('code input takes digits only and reports completion', (tester) async {
    String? done;
    var last = '';
    await tester.pumpWidget(_app(FieldCodeInput(
      label: 'OTP',
      onChanged: (v) => last = v,
      onCompleted: (v) => done = v,
    )));
    expect(find.text('0'), findsNWidgets(4));

    await tester.enterText(find.byType(TextField), '12a3456');
    await tester.pump();
    expect(last, '1234');
    expect(done, '1234');
    expect(find.text('0'), findsNothing);

    await tester.pumpWidget(_app(FieldCodeInput(onChanged: (_) {}, error: 'Enter the 4-digit OTP')));
    expect(find.text('Enter the 4-digit OTP'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('fields ignore the app theme border (no box inside the box)', (tester) async {
    const square = OutlineInputBorder(borderRadius: BorderRadius.zero);
    await tester.pumpWidget(MaterialApp(
      theme: ThemeData(
        inputDecorationTheme: const InputDecorationTheme(
          enabledBorder: square,
          focusedBorder: square,
          contentPadding: EdgeInsets.all(12),
        ),
      ),
      home: Scaffold(
        body: Column(children: [
          const FieldInput(label: 'User ID', placeholder: 'Enter user ID'),
          FieldSearchBar(placeholder: 'Search', onChanged: (_) {}),
        ]),
      ),
    ));
    for (final d in tester.widgetList<InputDecorator>(find.byType(InputDecorator))) {
      expect(d.decoration.enabledBorder, InputBorder.none);
      expect(d.decoration.focusedBorder, InputBorder.none);
      expect(d.decoration.contentPadding, EdgeInsets.zero);
    }
  });
}
