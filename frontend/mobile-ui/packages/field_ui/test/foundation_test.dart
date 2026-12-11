import 'package:field_ui/field_ui.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  testWidgets('FieldIcon draws a design-system SVG or a Lucide fallback', (
    tester,
  ) async {
    await tester.pumpWidget(
      const MaterialApp(
        home: Row(
          children: [
            FieldIcon(FieldIcons.check),
            FieldIcon.lucide(LucideIcons.wifiOff, semanticLabel: 'Offline'),
          ],
        ),
      ),
    );

    final icon = tester.widget<Icon>(find.byType(Icon));
    expect(icon.icon, LucideIcons.wifiOff);
    expect(icon.size, FieldSize.iconMd);
    expect(find.bySemanticsLabel('Offline'), findsOneWidget);
  });

  testWidgets('FieldSkeleton keeps the layout and swaps in the content', (
    tester,
  ) async {
    Widget host(bool loading) => MaterialApp(
      home: FieldSkeleton(loading: loading, child: const Text('Site A')),
    );

    await tester.pumpWidget(host(true));
    expect(find.text('Site A'), findsOneWidget);

    await tester.pumpWidget(host(false));
    await tester.pumpAndSettle();
    expect(find.text('Site A'), findsOneWidget);
  });
}
