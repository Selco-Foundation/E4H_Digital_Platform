import 'package:field_ui/field_ui.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

Widget _host(Widget child) => MaterialApp(
  home: Scaffold(
    body: SingleChildScrollView(
      padding: const EdgeInsets.all(24),
      child: SizedBox(width: 327, child: child),
    ),
  ),
);

void main() {
  testWidgets('P2 components render without layout errors', (tester) async {
    tester.view.physicalSize = const Size(1080, 6000);
    tester.view.devicePixelRatio = 3;
    addTearDown(tester.view.reset);
    var tapped = 0;
    String? picked;
    await tester.pumpWidget(
      _host(
        StatefulBuilder(
          builder: (context, set) {
            return Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                for (final v in FieldButtonVariant.values)
                  for (final s in FieldButtonSize.values)
                    FieldButton(
                      label: 'Submit',
                      onPressed: () => tapped++,
                      variant: v,
                      size: s,
                      iconLeft: FieldIcons.upload,
                    ),
                const FieldButton(label: 'Disabled', onPressed: null),
                FieldButton(
                  label: 'Sending',
                  onPressed: () {},
                  processing: true,
                  fullWidth: true,
                ),
                Row(
                  children: [
                    for (final v in FieldIconButtonVariant.values)
                      FieldIconButton(
                        icon: FieldIcons.filter,
                        label: 'Filter',
                        onPressed: () {},
                        variant: v,
                      ),
                  ],
                ),
                const FieldInput(
                  label: 'Capacity',
                  required: true,
                  suffix: 'kWp',
                  placeholder: 'Enter',
                ),
                const FieldInput(
                  label: 'Order',
                  prefilled: 'Filled for you',
                  initialValue: 'ABC',
                ),
                const FieldInput(
                  label: 'Serial',
                  error: 'Enter the serial number',
                  action: FieldInputAction(
                    icon: FieldIcons.scan,
                    label: 'Scan',
                    onPressed: null,
                  ),
                ),
                const FieldInput(
                  label: 'Notes',
                  maxLines: 3,
                  helper: 'Optional',
                ),
                const FieldSearchBar(
                  placeholder: 'Search',
                  clearLabel: 'Clear',
                ),
                FieldDropdown<String>(
                  label: 'District',
                  placeholder: 'Select',
                  searchPlaceholder: 'Search',
                  value: picked,
                  options: const [
                    FieldOption('a', 'Alpha'),
                    FieldOption('b', 'Beta'),
                  ],
                  onChanged: (v) => set(() => picked = v),
                ),
                FieldCheckbox(
                  value: true,
                  onChanged: (_) {},
                  label: 'Last 7 days',
                ),
                const FieldCheckbox(
                  value: null,
                  tristate: true,
                  onChanged: null,
                  label: 'Some',
                ),
                FieldRadio<int>(
                  value: 1,
                  groupValue: 1,
                  onChanged: (_) {},
                  label: 'Newest',
                ),
                FieldSwitch(
                  value: true,
                  onChanged: (_) {},
                  label: 'Remember me',
                  labelFirst: true,
                ),
                const Wrap(
                  spacing: 8,
                  children: [
                    FieldChip('Done', tone: FieldChipTone.success),
                    FieldChip('Needs 2', tone: FieldChipTone.warning),
                    FieldChip('3', tone: FieldChipTone.count),
                    FieldStepNumberChip(4),
                  ],
                ),
                FieldTag(
                  'Success',
                  tone: FieldTagTone.success,
                  onRemove: () {},
                ),
                for (final t in FieldTone.values)
                  FieldToast(title: 'Saved', body: 'Nothing is lost', tone: t),
                const FieldAlert('This cannot be undone.'),
                for (final t in FieldTone.values)
                  FieldNotice('Saved on this phone as you type.', tone: t),
                const FieldNotice.hint(
                  'Bookmarked work opens with no network.',
                ),
                const FieldProgressBar(value: 4 / 7, caption: 'Completed'),
                const FieldStepper(step: 2, total: 5, caption: 'Step 2 of 5'),
                const FieldEmptyState(
                  title: 'No results',
                  body: 'Try another search',
                  actionLabel: 'Clear search',
                ),
                const FieldResultState(
                  kind: FieldResultKind.success,
                  title: 'Report sent',
                  body: 'Pending approval',
                ),
                const FieldResultState(
                  kind: FieldResultKind.progress,
                  title: 'Sending',
                  progress: 0.4,
                ),
                const FieldStatusSteps(
                  steps: [
                    FieldStatusStep(
                      title: 'Details',
                      state: FieldStepState.done,
                    ),
                    FieldStatusStep(
                      title: 'Photos',
                      state: FieldStepState.current,
                      detail: 'Photo 9 of 17',
                    ),
                    FieldStatusStep(
                      title: 'Approval',
                      state: FieldStepState.pending,
                    ),
                    FieldStatusStep(
                      title: 'Done',
                      state: FieldStepState.waiting,
                      detail: 'Waiting',
                    ),
                  ],
                ),
                const FieldModal(
                  title: 'Attention',
                  icon: FieldModalIcon.warning,
                  body: 'Body',
                ),
                FieldBottomSheet(
                  title: 'Sort by',
                  headerActionLabel: 'Clear all',
                  onHeaderAction: () {},
                  actions: [
                    FieldButton.secondary(label: 'Cancel', onPressed: () {}),
                    FieldButton(label: 'Apply', onPressed: () {}),
                  ],
                  child: const Text('x'),
                ),
              ],
            );
          },
        ),
      ),
    );
    await tester.pump(const Duration(milliseconds: 100));
    expect(tester.takeException(), isNull);

    await tester.tap(find.text('Submit').first);
    expect(tapped, 1);

    await tester.tap(find.text('Select'));
    await tester.pump();
    await tester.tap(find.text('Beta'));
    await tester.pump();
    expect(picked, 'b');
    expect(tester.takeException(), isNull);
  });

  testWidgets('modal and sheet helpers open', (tester) async {
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: Builder(
            builder: (context) {
              return Column(
                children: [
                  FieldButton(
                    label: 'modal',
                    onPressed:
                        () => showFieldModal<void>(
                          context,
                          builder:
                              (_) => const FieldModal(
                                title: 'Attention',
                                icon: FieldModalIcon.success,
                              ),
                        ),
                  ),
                  FieldButton(
                    label: 'sheet',
                    onPressed:
                        () => showFieldBottomSheet<void>(
                          context,
                          builder:
                              (_) => const FieldBottomSheet(
                                title: 'Filter',
                                child: Text('body'),
                              ),
                        ),
                  ),
                  FieldButton(
                    label: 'toast',
                    onPressed: () => showFieldToast(context, title: 'Saved'),
                  ),
                ],
              );
            },
          ),
        ),
      ),
    );
    await tester.tap(find.text('modal'));
    await tester.pumpAndSettle();
    expect(find.text('Attention'), findsOneWidget);
    Navigator.of(tester.element(find.text('Attention'))).pop();
    await tester.pumpAndSettle();
    await tester.tap(find.text('sheet'));
    await tester.pumpAndSettle();
    expect(find.text('Filter'), findsOneWidget);
    Navigator.of(tester.element(find.text('Filter'))).pop();
    await tester.pumpAndSettle();
    await tester.tap(find.text('toast'));
    await tester.pump(const Duration(milliseconds: 300));
    expect(find.text('Saved'), findsOneWidget);
  });
}
