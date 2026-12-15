import 'package:field_ui/field_ui.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

const _strings = FieldScanStrings(
  title: 'Scan the serial number',
  close: 'Close scanner',
  hint: 'Hold steady over the barcode on the label',
  found: 'Barcode found',
  searching: 'Looking for a barcode…',
  codeLabel: 'Serial number',
  scanAgain: 'Scan again',
  use: 'Use number',
  manual: 'Type the number',
);

void main() {
  testWidgets('scan screen: searching, then found with Scan again / Use number', (tester) async {
    String? used;
    var again = 0;
    Widget screen(String? code) => MaterialApp(
      home: Scaffold(
        body: FieldScanScreen(
          strings: _strings,
          onClose: () {},
          onScanAgain: () => again++,
          onUse: (c) => used = c,
          foundCode: code,
        ),
      ),
    );

    await tester.pumpWidget(screen(null));
    expect(find.text('Looking for a barcode…'), findsOneWidget);
    expect(find.text('Hold steady over the barcode on the label'), findsOneWidget);
    expect(find.text('Use number'), findsNothing);

    await tester.pumpWidget(screen('SN-90123'));
    await tester.pump();
    expect(find.text('Barcode found'), findsOneWidget);
    expect(find.text('SN-90123'), findsOneWidget);
    await tester.tap(find.text('Scan again'));
    await tester.tap(find.text('Use number'));
    expect(again, 1);
    expect(used, 'SN-90123');
  });

  testWidgets('scan screen shows a message instead of the camera, and manual entry', (tester) async {
    var manual = 0;
    await tester.pumpWidget(MaterialApp(
      home: Scaffold(
        body: FieldScanScreen(
          strings: _strings,
          onClose: () {},
          onScanAgain: () {},
          onUse: (_) {},
          onManual: () => manual++,
          message: 'Camera not available',
        ),
      ),
    ));
    expect(find.text('Camera not available'), findsOneWidget);
    expect(find.text('Looking for a barcode…'), findsNothing);
    await tester.tap(find.text('Type the number'));
    expect(manual, 1);
  });
}
