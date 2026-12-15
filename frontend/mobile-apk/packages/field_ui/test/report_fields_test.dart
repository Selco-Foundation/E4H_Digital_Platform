import 'dart:typed_data';

import 'package:field_ui/field_ui.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  testWidgets('count stepper stays inside min and max', (tester) async {
    var value = 1;
    await tester.pumpWidget(MaterialApp(
      home: Scaffold(
        body: StatefulBuilder(
          builder: (context, set) => FieldCountStepper(
            label: 'How many batteries',
            value: value,
            min: 1,
            max: 2,
            onChanged: (v) => set(() => value = v),
          ),
        ),
      ),
    ));
    await tester.tap(find.bySemanticsLabel('Fewer'));
    await tester.pump();
    expect(value, 1);
    await tester.tap(find.bySemanticsLabel('More'));
    await tester.pump();
    await tester.tap(find.bySemanticsLabel('More'));
    await tester.pump();
    expect(value, 2);
  });

  testWidgets('photo field adds, shows and removes photos', (tester) async {
    var adds = 0;
    int? removed;
    final img = MemoryImage(Uint8List.fromList(const [0]));
    await tester.pumpWidget(MaterialApp(
      home: Scaffold(
        body: FieldPhotoField(
          label: 'Photo of battery',
          photos: [FieldPhotoItem(image: img, name: 'battery_1.jpg')],
          onAdd: () => adds++,
          onRemove: (i) => removed = i,
          addText: 'Add photo',
          addLabel: 'Add photo of battery',
          removeLabel: 'Remove photo',
          error: 'Add a photo',
        ),
      ),
    ));
    expect(find.text('battery_1.jpg'), findsOneWidget);
    expect(find.text('Add a photo'), findsOneWidget);
    await tester.tap(find.bySemanticsLabel('Add photo of battery'));
    await tester.tap(find.bySemanticsLabel('Remove photo'));
    expect(adds, 1);
    expect(removed, 0);
  });
}
