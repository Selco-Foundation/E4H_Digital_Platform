import 'package:field_ui/field_ui.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

Widget _app(Widget child) => MaterialApp(home: Scaffold(body: child));

void main() {
  testWidgets(
    'installation card toggles, bookmarks and shows details when open',
    (tester) async {
      var expanded = false;
      var marks = 0;
      await tester.pumpWidget(
        _app(
          StatefulBuilder(
            builder:
                (context, setState) => SingleChildScrollView(
                  child: FieldInstallationCard(
                    title: 'Ravi Kumar',
                    place: 'Nalgonda, Chandur',
                    statusLabel: 'In progress',
                    statusTone: FieldChipTone.warning,
                    expanded: expanded,
                    onToggle: () => setState(() => expanded = !expanded),
                    expandLabel: 'Expand',
                    collapseLabel: 'Collapse',
                    onBookmark: () => marks++,
                    details: const [('Project:', 'Solar Pumps')],
                    progress: 0.4,
                    progressCaption: 'Filled',
                    actions: [
                      FieldButton(
                        label: 'Continue Installation',
                        onPressed: () {},
                      ),
                    ],
                  ),
                ),
          ),
        ),
      );
      expect(find.text('Ravi Kumar'), findsOneWidget);
      expect(find.text('In progress'), findsOneWidget);
      expect(find.text('Solar Pumps'), findsNothing);
      await tester.tap(find.bySemanticsLabel('Expand'));
      await tester.pumpAndSettle();
      expect(find.text('Solar Pumps'), findsOneWidget);
      await tester.tap(find.bySemanticsLabel('Bookmark'));
      expect(marks, 1);
    },
  );

  testWidgets('sort sheet returns the picked option', (tester) async {
    String? picked;
    await tester.pumpWidget(
      _app(
        Builder(
          builder:
              (context) => FieldButton(
                label: 'Sort',
                onPressed:
                    () async =>
                        picked = await showFieldSortSheet<String>(
                          context,
                          title: 'Sort by',
                          options: const [
                            FieldOption('a', 'Newest'),
                            FieldOption('b', 'Oldest'),
                          ],
                          current: 'a',
                          cancelLabel: 'Cancel',
                          applyLabel: 'Apply',
                        ),
              ),
        ),
      ),
    );
    await tester.tap(find.text('Sort'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Oldest'));
    await tester.pump();
    await tester.tap(find.text('Apply'));
    await tester.pumpAndSettle();
    expect(picked, 'b');
  });

  testWidgets('filter sheet returns selected values', (tester) async {
    Map<String, Set<String>>? picked;
    await tester.pumpWidget(
      _app(
        Builder(
          builder:
              (context) => FieldButton(
                label: 'Filter',
                onPressed:
                    () async =>
                        picked = await showFieldFilterSheet(
                          context,
                          categories: const [
                            FieldFilterCategory(
                              key: 'district',
                              label: 'District',
                              options: [
                                FieldOption('Nalgonda', 'Nalgonda'),
                                FieldOption('Warangal', 'Warangal'),
                              ],
                            ),
                          ],
                          selected: const {},
                          strings: const FieldFilterStrings(
                            title: 'Filter reports by',
                            clearAll: 'clear all filters',
                            cancel: 'Cancel',
                            apply: 'Show reports',
                            search: 'Search',
                            noMatches: 'No matches',
                          ),
                        ),
              ),
        ),
      ),
    );
    await tester.tap(find.text('Filter'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Warangal'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Show reports'));
    await tester.pumpAndSettle();
    expect(picked?['district'], {'Warangal'});
  });

  testWidgets('list pane shows count, items and empty state', (tester) async {
    await tester.pumpWidget(
      _app(
        const FieldListPane(
          countText: '2 installations',
          empty: FieldEmptyState(title: 'No installations here'),
          items: [Text('one'), Text('two')],
        ),
      ),
    );
    expect(find.text('2 installations'), findsOneWidget);
    expect(find.text('two'), findsOneWidget);
    await tester.pumpWidget(
      _app(
        const FieldListPane(
          empty: FieldEmptyState(title: 'No installations here'),
          items: [],
        ),
      ),
    );
    expect(find.text('No installations here'), findsOneWidget);
  });
}
