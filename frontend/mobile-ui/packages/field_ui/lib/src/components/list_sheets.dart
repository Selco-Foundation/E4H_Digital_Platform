import 'package:flutter/material.dart';

import '../foundation/colors.dart';
import '../foundation/dimens.dart';
import '../foundation/typography.dart';
import 'buttons.dart';
import 'inputs.dart';
import 'overlays.dart';
import 'pressable.dart';
import 'selection.dart';

/// "Sort by" sheet: radio list, Cancel / Apply (Apply only when changed).
Future<T?> showFieldSortSheet<T>(
  BuildContext context, {
  required String title,
  required List<FieldOption<T>> options,
  required T current,
  required String cancelLabel,
  required String applyLabel,
}) {
  var draft = current;
  return showFieldBottomSheet<T>(
    context,
    builder:
        (sheetContext) => StatefulBuilder(
          builder:
              (context, set) => FieldBottomSheet(
                title: title,
                actions: [
                  FieldButton.secondary(
                    label: cancelLabel,
                    size: FieldButtonSize.md,
                    onPressed: () => Navigator.of(sheetContext).pop(),
                  ),
                  FieldButton(
                    label: applyLabel,
                    size: FieldButtonSize.md,
                    onPressed:
                        draft == current
                            ? null
                            : () => Navigator.of(sheetContext).pop(draft),
                  ),
                ],
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    for (final o in options)
                      SizedBox(
                        height: 34,
                        child: FieldRadio<T>(
                          value: o.value,
                          groupValue: draft,
                          label: o.label,
                          dense: true,
                          onChanged: (v) => set(() => draft = v),
                        ),
                      ),
                  ],
                ),
              ),
        ),
  );
}

/// A category in the filter sheet (Project, District, Block, Date).
class FieldFilterCategory {
  const FieldFilterCategory({
    required this.key,
    required this.label,
    required this.options,
  });

  final String key;
  final String label;
  final List<FieldOption<String>> options;
}

/// Texts of the filter sheet, already translated.
class FieldFilterStrings {
  const FieldFilterStrings({
    required this.title,
    required this.clearAll,
    required this.cancel,
    required this.apply,
    required this.search,
    required this.noMatches,
  });

  final String title;
  final String clearAll;
  final String cancel;
  final String apply;
  final String search;
  final String noMatches;
}

/// Category column + searchable checkbox options. Selections carry across
/// categories until [apply]. Returns the new selection (key -> values).
Future<Map<String, Set<String>>?> showFieldFilterSheet(
  BuildContext context, {
  required List<FieldFilterCategory> categories,
  required Map<String, Set<String>> selected,
  required FieldFilterStrings strings,
}) {
  return showFieldBottomSheet<Map<String, Set<String>>>(
    context,
    builder:
        (_) => _FilterSheet(
          categories: categories,
          selected: selected,
          strings: strings,
        ),
  );
}

class _FilterSheet extends StatefulWidget {
  const _FilterSheet({
    required this.categories,
    required this.selected,
    required this.strings,
  });

  final List<FieldFilterCategory> categories;
  final Map<String, Set<String>> selected;
  final FieldFilterStrings strings;

  @override
  State<_FilterSheet> createState() => _FilterSheetState();
}

class _FilterSheetState extends State<_FilterSheet> {
  late final Map<String, Set<String>> _draft = {
    for (final c in widget.categories) c.key: {...?widget.selected[c.key]},
  };
  late String _cat = widget.categories.first.key;
  final _q = TextEditingController();

  @override
  void dispose() {
    _q.dispose();
    super.dispose();
  }

  int get _count => _draft.values.fold(0, (a, v) => a + v.length);

  bool get _changed {
    for (final c in widget.categories) {
      final a = _draft[c.key] ?? const {};
      final b = widget.selected[c.key] ?? const {};
      if (a.length != b.length || !a.containsAll(b)) return true;
    }
    return false;
  }

  @override
  Widget build(BuildContext context) {
    final s = widget.strings;
    final cat = widget.categories.firstWhere((c) => c.key == _cat);
    final q = _q.text.trim().toLowerCase();
    final opts =
        cat.options.where((o) => o.label.toLowerCase().contains(q)).toList();
    final sel = _draft[_cat]!;
    return FieldBottomSheet(
      title: s.title,
      headerActionLabel: s.clearAll,
      onHeaderAction:
          _count == 0
              ? null
              : () => setState(() => _draft.forEach((_, v) => v.clear())),
      actions: [
        FieldButton.secondary(
          label: s.cancel,
          size: FieldButtonSize.md,
          onPressed: () => Navigator.of(context).pop(),
        ),
        FieldButton(
          label: s.apply,
          size: FieldButtonSize.md,
          onPressed: _changed ? () => Navigator.of(context).pop(_draft) : null,
        ),
      ],
      child: SizedBox(
        height: 274,
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Container(
              width: 74,
              decoration: const BoxDecoration(
                border: Border(
                  right: BorderSide(color: FieldColors.borderDefault),
                ),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  for (final c in widget.categories)
                    FieldPressable(
                      onTap:
                          () => setState(() {
                            _cat = c.key;
                            _q.clear();
                          }),
                      semanticLabel: c.label,
                      selected: c.key == _cat,
                      builder: (context, _) {
                        final on = c.key == _cat;
                        final n = _draft[c.key]!.length;
                        return Container(
                          height: 28,
                          margin: const EdgeInsets.only(bottom: 6),
                          padding: const EdgeInsetsDirectional.only(start: 10),
                          alignment: AlignmentDirectional.centerStart,
                          decoration: BoxDecoration(
                            border: BorderDirectional(
                              start: BorderSide(
                                color:
                                    on
                                        ? FieldColors.primary500
                                        : const Color(0x00000000),
                                width: 2,
                              ),
                            ),
                          ),
                          child: Text(
                            n == 0 ? c.label : '${c.label} ($n)',
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: (on
                                    ? FieldText.captionSemibold
                                    : FieldText.caption)
                                .copyWith(
                                  color:
                                      on
                                          ? FieldColors.primary600
                                          : FieldColors.textTertiary,
                                ),
                          ),
                        );
                      },
                    ),
                ],
              ),
            ),
            const SizedBox(width: FieldSpace.s4),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  FieldSearchBar(
                    controller: _q,
                    placeholder: s.search,
                    semanticLabel: '${s.search} ${cat.label}',
                    onChanged: (_) => setState(() {}),
                  ),
                  const SizedBox(height: FieldSpace.s2),
                  Expanded(
                    child:
                        opts.isEmpty
                            ? Text(
                              s.noMatches,
                              style: FieldText.caption.copyWith(
                                color: FieldColors.textTertiary,
                              ),
                            )
                            : ListView(
                              padding: EdgeInsets.zero,
                              children: [
                                for (final o in opts)
                                  SizedBox(
                                    height: 34,
                                    child: FieldCheckbox(
                                      dense: true,
                                      value: sel.contains(o.value),
                                      label: o.label,
                                      onChanged:
                                          (v) => setState(
                                            () =>
                                                v
                                                    ? sel.add(o.value)
                                                    : sel.remove(o.value),
                                          ),
                                    ),
                                  ),
                              ],
                            ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
