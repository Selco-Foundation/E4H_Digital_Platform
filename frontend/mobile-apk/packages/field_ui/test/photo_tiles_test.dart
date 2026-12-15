import 'package:field_ui/field_ui.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  Widget host(Widget child) => MaterialApp(home: Scaffold(body: SizedBox(width: 360, child: child)));

  testWidgets('photo tiles: one tile per photo, one + per photo still needed', (tester) async {
    final calls = <String>[];
    await tester.pumpWidget(host(FieldPhotoTiles(
      photos: const [null],
      slots: 2,
      onAdd: (t) => calls.add('add $t'),
      onRemove: (i) => calls.add('remove $i'),
      onReplace: (i) => calls.add('replace $i'),
      onOpen: (i) => calls.add('open $i'),
      addLabel: 'Add photo',
      removeLabel: 'Remove photo',
      replaceLabel: 'Replace photo',
      photoLabel: 'Photo {n}',
    )));

    expect(find.bySemanticsLabel('Add photo'), findsNWidgets(2));
    await tester.tap(find.bySemanticsLabel('Add photo').last);
    await tester.tap(find.bySemanticsLabel('Remove photo'));
    await tester.tap(find.bySemanticsLabel('Replace photo'));
    await tester.tap(find.bySemanticsLabel('Photo 1'));
    expect(calls, ['add 2', 'remove 0', 'replace 0', 'open 0']);
  });

  testWidgets('photo tiles: every tile is disabled while one is busy', (tester) async {
    final calls = <String>[];
    await tester.pumpWidget(host(FieldPhotoTiles(
      photos: const [null],
      slots: 1,
      busyTile: 1,
      onAdd: (t) => calls.add('add'),
      onRemove: (i) => calls.add('remove'),
      onReplace: (i) => calls.add('replace'),
      onOpen: (i) => calls.add('open'),
      addLabel: 'Add photo',
      removeLabel: 'Remove photo',
      replaceLabel: 'Replace photo',
      photoLabel: 'Photo {n}',
    )));
    expect(find.byType(CircularProgressIndicator), findsOneWidget);
    await tester.tap(find.bySemanticsLabel('Remove photo'));
    await tester.tap(find.bySemanticsLabel('Photo 1'));
    expect(calls, isEmpty);
  });

  testWidgets('viewer: title, page caption and message', (tester) async {
    var closed = false;
    await tester.pumpWidget(MaterialApp(
      home: Scaffold(
        body: FieldViewerScreen(
          title: 'card.pdf',
          closeLabel: 'Close',
          onClose: () => closed = true,
          caption: 'Page 1 of 3',
          message: "Couldn't open this file.",
        ),
      ),
    ));
    expect(find.text('card.pdf'), findsOneWidget);
    expect(find.text('Page 1 of 3'), findsOneWidget);
    expect(find.text("Couldn't open this file."), findsOneWidget);
    await tester.tap(find.bySemanticsLabel('Close'));
    expect(closed, isTrue);
  });
}
