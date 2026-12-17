import 'package:field_ui/field_ui.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

Widget _host(double width, Widget child) => MaterialApp(
  home: Scaffold(body: Center(child: SizedBox(width: width, child: child))),
);

void main() {
  testWidgets(
    'installation card shows the title icon left of the name only when given',
    (tester) async {
      Widget card({String? icon}) => FieldInstallationCard(
        title: 'centre3',
        place: 'Koppal, Kukunoor',
        statusLabel: 'New',
        statusTone: FieldChipTone.success,
        expanded: false,
        onToggle: () {},
        expandLabel: 'Expand',
        collapseLabel: 'Collapse',
        titleIcon: icon,
      );

      await tester.pumpWidget(_host(327, card()));
      final plainIcons = find.byType(FieldIcon).evaluate().length;

      await tester.pumpWidget(_host(327, card(icon: FieldIcons.wrench)));
      expect(find.byType(FieldIcon).evaluate().length, plainIcons + 1);
      final icon = find.byWidgetPredicate(
        (w) => w is FieldIcon && w.name == FieldIcons.wrench,
      );
      expect(icon, findsOneWidget);
      expect(
        tester.getTopRight(icon).dx,
        lessThan(tester.getTopLeft(find.text('centre3')).dx),
      );
      expect(tester.widget<FieldIcon>(icon).color, FieldColors.textPrimary);
      expect(tester.takeException(), isNull);
    },
  );

  testWidgets('expanded code boxes fill a card without overflowing', (
    tester,
  ) async {
    // Card content width: 327 - 2 x 12 padding. Fixed 64px boxes need 304.
    await tester.pumpWidget(
      _host(303, FieldCodeInput(length: 4, onChanged: (_) {}, expand: true)),
    );
    expect(tester.takeException(), isNull);
    final boxes = find.text('0');
    expect(boxes, findsNWidgets(4));
    final first = tester.getCenter(boxes.at(0)).dx;
    final last = tester.getCenter(boxes.at(3)).dx;
    expect(last - first, greaterThan(200));
  });
}
