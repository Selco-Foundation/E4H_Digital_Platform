import 'package:field_ui/field_ui.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  Widget host(Widget child) => MaterialApp(home: Scaffold(body: SizedBox(width: 360, child: child)));

  testWidgets('read-only photo tiles: no add, remove or replace; tap opens', (tester) async {
    final opened = <int>[];
    await tester.pumpWidget(host(FieldPhotoTiles(
      photos: const [null, null],
      slots: 2,
      readOnly: true,
      onAdd: null,
      onRemove: null,
      onReplace: null,
      onOpen: opened.add,
      addLabel: 'Add photo',
      removeLabel: 'Remove photo',
      replaceLabel: 'Replace photo',
      photoLabel: 'Photo {n}',
    )));

    expect(find.bySemanticsLabel('Add photo'), findsNothing);
    expect(find.bySemanticsLabel('Remove photo'), findsNothing);
    expect(find.bySemanticsLabel('Replace photo'), findsNothing);
    await tester.tap(find.bySemanticsLabel('Photo 2'));
    expect(opened, [1]);
  });

  testWidgets('file list: names shown, no remove, tap opens', (tester) async {
    final opened = <int>[];
    await tester.pumpWidget(host(FieldFileList(
      files: const [FieldPhotoItem.file(name: 'invoice.pdf', icon: FieldIcons.file), FieldPhotoItem.file(name: 'card.pdf')],
      onOpen: opened.add,
    )));

    expect(find.text('invoice.pdf'), findsOneWidget);
    expect(find.text('card.pdf'), findsOneWidget);
    await tester.tap(find.text('card.pdf'));
    expect(opened, [1]);
  });
}
