import 'package:flutter/material.dart';

import '../foundation/colors.dart';
import '../foundation/dimens.dart';
import '../foundation/icons.dart';
import '../foundation/typography.dart';
import 'buttons.dart';
import 'inputs.dart';
import 'overlays.dart';
import 'pressable.dart';

/// "dd-mm-yyyy", the date format the design uses in fields.
String fieldDateText(DateTime d) =>
    '${d.day.toString().padLeft(2, '0')}-${d.month.toString().padLeft(2, '0')}-${d.year}';

/// "11:30 AM" style text. [am]/[pm] are the translated suffixes.
String fieldTimeText(TimeOfDay t, {String am = 'AM', String pm = 'PM'}) {
  final h = t.hourOfPeriod == 0 ? 12 : t.hourOfPeriod;
  return '$h:${t.minute.toString().padLeft(2, '0')} ${t.period == DayPeriod.am ? am : pm}';
}

/// The grey box a date or time field shows: the value as text (or
/// [placeholder]) and a calendar / clock icon on the right.
class FieldPickerField extends StatelessWidget {
  const FieldPickerField({
    super.key,
    required this.valueText,
    required this.placeholder,
    required this.onTap,
    this.icon = FieldIcons.calendar,
    this.label,
    this.required = false,
    this.helper,
    this.error,
  });

  final String? valueText;
  final String placeholder;

  /// Null disables the field.
  final VoidCallback? onTap;
  final String icon;
  final String? label;
  final bool required;
  final String? helper;
  final String? error;

  @override
  Widget build(BuildContext context) {
    final disabled = onTap == null;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      mainAxisSize: MainAxisSize.min,
      children: [
        if (label != null) ...[
          FieldLabel(label!, required: required, disabled: disabled),
          const SizedBox(height: FieldSpace.s1),
        ],
        FieldPressable(
          onTap: onTap,
          semanticLabel: [
            label,
            valueText ?? placeholder,
          ].whereType<String>().join(', '),
          builder:
              (context, pressed) => Container(
                height: FieldSize.inputHeight,
                padding: const EdgeInsets.symmetric(horizontal: FieldSpace.s3),
                decoration: BoxDecoration(
                  color: FieldColors.surface,
                  borderRadius: BorderRadius.circular(FieldRadius.xs),
                  border:
                      error != null
                          ? Border.all(color: FieldColors.error, width: 1.5)
                          : Border.all(
                            color:
                                pressed
                                    ? FieldColors.borderFocus
                                    : FieldColors.borderDefault,
                          ),
                ),
                child: Row(
                  children: [
                    Expanded(
                      child: Text(
                        valueText ?? placeholder,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        softWrap: false,
                        style: FieldText.body9.copyWith(
                          color:
                              disabled
                                  ? FieldColors.textDisabled
                                  : valueText == null
                                  ? FieldColors.textPlaceholder
                                  : FieldColors.textPrimary,
                        ),
                      ),
                    ),
                    const SizedBox(width: FieldSpace.s2),
                    FieldIcon(icon, color: FieldColors.iconMuted),
                  ],
                ),
              ),
        ),
        if (error != null || helper != null) ...[
          const SizedBox(height: FieldSpace.s1),
          FieldHelperText(helper: helper, error: error),
        ],
      ],
    );
  }
}

DateTime _day(DateTime d) => DateTime(d.year, d.month, d.day);

/// Month view with a year grid one tap away. Month and weekday names come
/// from the app's [MaterialLocalizations].
class FieldCalendar extends StatefulWidget {
  const FieldCalendar({
    super.key,
    required this.selected,
    required this.onSelected,
    required this.firstDate,
    required this.lastDate,
    this.previousLabel = 'Previous month',
    this.nextLabel = 'Next month',
  });

  final DateTime? selected;
  final ValueChanged<DateTime> onSelected;
  final DateTime firstDate;
  final DateTime lastDate;
  final String previousLabel;
  final String nextLabel;

  @override
  State<FieldCalendar> createState() => _FieldCalendarState();
}

class _FieldCalendarState extends State<FieldCalendar> {
  late DateTime _month;
  bool _years = false;
  ScrollController? _yearScroll;

  void _setYears(bool v) {
    _years = v;
    if (!v) {
      _yearScroll?.dispose();
      _yearScroll = null;
    }
  }

  @override
  void dispose() {
    _yearScroll?.dispose();
    super.dispose();
  }

  @override
  void initState() {
    super.initState();
    var start = widget.selected ?? DateTime.now();
    if (start.isBefore(widget.firstDate)) start = widget.firstDate;
    if (start.isAfter(widget.lastDate)) start = widget.lastDate;
    _month = DateTime(start.year, start.month);
  }

  bool _inRange(DateTime d) =>
      !d.isBefore(_day(widget.firstDate)) && !d.isAfter(_day(widget.lastDate));

  @override
  Widget build(BuildContext context) {
    final loc = MaterialLocalizations.of(context);
    final canPrev = DateTime(
      _month.year,
      _month.month,
    ).isAfter(DateTime(widget.firstDate.year, widget.firstDate.month));
    final canNext = DateTime(
      _month.year,
      _month.month,
    ).isBefore(DateTime(widget.lastDate.year, widget.lastDate.month));
    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Row(
          children: [
            FieldPressable(
              onTap: () => setState(() => _setYears(!_years)),
              semanticLabel: loc.formatMonthYear(_month),
              builder:
                  (context, pressed) => Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 10,
                      vertical: FieldSpace.s1,
                    ),
                    decoration: BoxDecoration(
                      color: pressed ? FieldColors.primary50 : null,
                      borderRadius: BorderRadius.circular(FieldRadius.sm),
                    ),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Text(
                          loc.formatMonthYear(_month),
                          style: FieldText.body11,
                        ),
                        const SizedBox(width: FieldSpace.s1),
                        FieldIcon(
                          _years
                              ? FieldIcons.chevronUp
                              : FieldIcons.chevronDown,
                          size: FieldSize.iconSm,
                          color: FieldColors.actionPrimary,
                        ),
                      ],
                    ),
                  ),
            ),
            const Spacer(),
            if (!_years) ...[
              FieldIconButton(
                icon: FieldIcons.chevronLeft,
                label: widget.previousLabel,
                size: FieldIconButtonSize.sm,
                onPressed:
                    canPrev
                        ? () => setState(
                          () =>
                              _month = DateTime(_month.year, _month.month - 1),
                        )
                        : null,
              ),
              FieldIconButton(
                icon: FieldIcons.chevronRight,
                label: widget.nextLabel,
                size: FieldIconButtonSize.sm,
                onPressed:
                    canNext
                        ? () => setState(
                          () =>
                              _month = DateTime(_month.year, _month.month + 1),
                        )
                        : null,
              ),
            ],
          ],
        ),
        const SizedBox(height: FieldSpace.s2),
        if (_years) _yearGrid() else _monthGrid(loc),
      ],
    );
  }

  Widget _monthGrid(MaterialLocalizations loc) {
    final first = loc.firstDayOfWeekIndex; // 0 = Sunday
    final weekdays = [
      for (var i = 0; i < 7; i++) loc.narrowWeekdays[(first + i) % 7],
    ];
    final lead =
        (DateTime(_month.year, _month.month, 1).weekday % 7 - first + 7) % 7;
    final daysInMonth = DateUtils.getDaysInMonth(_month.year, _month.month);
    final today = _day(DateTime.now());
    final sel = widget.selected == null ? null : _day(widget.selected!);
    final cells = <Widget>[
      for (final w in weekdays)
        SizedBox(
          height: 28,
          child: Center(
            child: Text(
              w,
              style: FieldText.caption.copyWith(
                color: FieldColors.textTertiary,
              ),
            ),
          ),
        ),
      for (var i = 0; i < lead; i++) const SizedBox(height: 38),
      for (var d = 1; d <= daysInMonth; d++)
        _dayCell(DateTime(_month.year, _month.month, d), today, sel, loc),
    ];
    final rows = <TableRow>[];
    for (var i = 0; i < cells.length; i += 7) {
      final slice = cells.sublist(i, (i + 7).clamp(0, cells.length));
      rows.add(
        TableRow(
          children: [
            ...slice,
            for (var j = slice.length; j < 7; j++) const SizedBox(height: 38),
          ],
        ),
      );
    }
    return Table(children: rows);
  }

  Widget _dayCell(
    DateTime d,
    DateTime today,
    DateTime? sel,
    MaterialLocalizations loc,
  ) {
    final enabled = _inRange(d);
    final isSel = sel == d;
    final isToday = today == d;
    return FieldPressable(
      onTap: enabled ? () => widget.onSelected(d) : null,
      semanticLabel: loc.formatFullDate(d),
      selected: isSel,
      builder:
          (context, pressed) => SizedBox(
            height: 38,
            child: Center(
              child: Container(
                width: 36,
                height: 36,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color:
                      isSel
                          ? FieldColors.actionPrimary
                          : pressed
                          ? FieldColors.primary50
                          : null,
                  border:
                      isToday && !isSel
                          ? Border.all(color: FieldColors.actionPrimary)
                          : null,
                ),
                child: Text(
                  '${d.day}',
                  style: FieldText.body9.copyWith(
                    color:
                        !enabled
                            ? FieldColors.actionDisabled
                            : isSel
                            ? FieldColors.textOnPrimary
                            : isToday
                            ? FieldColors.actionPrimary
                            : FieldColors.textPrimary,
                  ),
                ),
              ),
            ),
          ),
    );
  }

  Widget _yearGrid() {
    final years = [
      for (var y = widget.firstDate.year; y <= widget.lastDate.year; y++) y,
    ];
    final initialRow = (years.indexOf(_month.year) ~/ 3).clamp(0, 1 << 20);
    return SizedBox(
      height: 240,
      child: GridView.builder(
        controller:
            _yearScroll ??= ScrollController(
              initialScrollOffset: (initialRow - 2).clamp(0, 1 << 20) * 48.0,
            ),
        padding: const EdgeInsets.only(
          top: FieldSpace.s1,
          bottom: FieldSpace.s2,
        ),
        gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
          crossAxisCount: 3,
          mainAxisExtent: 40,
          mainAxisSpacing: FieldSpace.s2,
          crossAxisSpacing: FieldSpace.s2,
        ),
        itemCount: years.length,
        itemBuilder: (context, i) {
          final y = years[i];
          final isSel = y == _month.year;
          return FieldPressable(
            onTap:
                () => setState(() {
                  var m = DateTime(y, _month.month);
                  if (m.isBefore(
                    DateTime(widget.firstDate.year, widget.firstDate.month),
                  )) {
                    m = DateTime(widget.firstDate.year, widget.firstDate.month);
                  }
                  if (m.isAfter(
                    DateTime(widget.lastDate.year, widget.lastDate.month),
                  )) {
                    m = DateTime(widget.lastDate.year, widget.lastDate.month);
                  }
                  _month = m;
                  _setYears(false);
                }),
            semanticLabel: '$y',
            selected: isSel,
            builder:
                (context, pressed) => Container(
                  alignment: Alignment.center,
                  decoration: BoxDecoration(
                    color:
                        isSel
                            ? FieldColors.actionPrimary
                            : pressed
                            ? FieldColors.primary50
                            : null,
                    borderRadius: BorderRadius.circular(FieldRadius.xl3),
                  ),
                  child: Text(
                    '$y',
                    style: FieldText.body9.copyWith(
                      color:
                          isSel
                              ? FieldColors.textOnPrimary
                              : FieldColors.textPrimary,
                    ),
                  ),
                ),
          );
        },
      ),
    );
  }
}

/// Opens a [FieldCalendar] in a bottom sheet with Cancel / Select.
/// Returns the picked date only on Select.
Future<DateTime?> showFieldDatePicker(
  BuildContext context, {
  required DateTime? initial,
  required DateTime firstDate,
  required DateTime lastDate,
  required String title,
  required String cancelLabel,
  required String selectLabel,
}) {
  DateTime? picked = initial;
  return showFieldBottomSheet<DateTime>(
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
                    label: selectLabel,
                    size: FieldButtonSize.md,
                    onPressed:
                        picked == null
                            ? null
                            : () => Navigator.of(sheetContext).pop(picked),
                  ),
                ],
                child: FieldCalendar(
                  selected: picked,
                  firstDate: firstDate,
                  lastDate: lastDate,
                  onSelected: (d) => set(() => picked = d),
                ),
              ),
        ),
  );
}

/// Three scrolling columns: hour 1–12, minute in [minuteStep]s, AM/PM.
class FieldTimeWheel extends StatelessWidget {
  const FieldTimeWheel({
    super.key,
    required this.value,
    required this.onChanged,
    this.minuteStep = 5,
    this.amLabel = 'AM',
    this.pmLabel = 'PM',
  });

  final TimeOfDay value;
  final ValueChanged<TimeOfDay> onChanged;
  final int minuteStep;
  final String amLabel;
  final String pmLabel;

  @override
  Widget build(BuildContext context) {
    final hour12 = value.hourOfPeriod == 0 ? 12 : value.hourOfPeriod;
    final isPm = value.period == DayPeriod.pm;
    final hours = [for (var h = 1; h <= 12; h++) h];
    final minutes = [for (var m = 0; m < 60; m += minuteStep) m];
    TimeOfDay make(int h12, int m, bool pm) =>
        TimeOfDay(hour: (h12 % 12) + (pm ? 12 : 0), minute: m);

    return Row(
      children: [
        Expanded(
          child: _Column(
            labels: [for (final h in hours) '$h'],
            selectedIndex: hours.indexOf(hour12),
            onSelected: (i) => onChanged(make(hours[i], value.minute, isPm)),
          ),
        ),
        const SizedBox(width: FieldSpace.s2),
        Expanded(
          child: _Column(
            labels: [for (final m in minutes) m.toString().padLeft(2, '0')],
            selectedIndex: minutes.indexOf(value.minute),
            onSelected: (i) => onChanged(make(hour12, minutes[i], isPm)),
          ),
        ),
        const SizedBox(width: FieldSpace.s2),
        Expanded(
          child: _Column(
            labels: [amLabel, pmLabel],
            selectedIndex: isPm ? 1 : 0,
            onSelected: (i) => onChanged(make(hour12, value.minute, i == 1)),
          ),
        ),
      ],
    );
  }
}

class _Column extends StatefulWidget {
  const _Column({
    required this.labels,
    required this.selectedIndex,
    required this.onSelected,
  });

  final List<String> labels;
  final int selectedIndex;
  final ValueChanged<int> onSelected;

  @override
  State<_Column> createState() => _ColumnState();
}

class _ColumnState extends State<_Column> {
  static const _item = 40.0;
  static const _gap = FieldSpace.s1;
  late final ScrollController _c = ScrollController(
    initialScrollOffset:
        widget.selectedIndex < 0
            ? 0
            : ((widget.selectedIndex - 2) * (_item + _gap)).clamp(
              0,
              double.infinity,
            ),
  );

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      height: 200,
      child: ListView.separated(
        controller: _c,
        padding: const EdgeInsets.all(2),
        itemCount: widget.labels.length,
        separatorBuilder: (_, __) => const SizedBox(height: _gap),
        itemBuilder: (context, i) {
          final sel = i == widget.selectedIndex;
          return FieldPressable(
            onTap: () => widget.onSelected(i),
            semanticLabel: widget.labels[i],
            selected: sel,
            builder:
                (context, pressed) => Container(
                  height: _item,
                  alignment: Alignment.center,
                  decoration: BoxDecoration(
                    color:
                        sel
                            ? FieldColors.primary500
                            : pressed
                            ? FieldColors.surfaceAccent
                            : null,
                    borderRadius: BorderRadius.circular(FieldRadius.xl3),
                  ),
                  child: Text(
                    widget.labels[i],
                    style: FieldText.body9.copyWith(
                      color:
                          sel
                              ? FieldColors.textOnPrimary
                              : FieldColors.textPrimary,
                    ),
                  ),
                ),
          );
        },
      ),
    );
  }
}

/// Opens a [FieldTimeWheel] in a bottom sheet with Cancel / Select.
/// Minutes are rounded down to [minuteStep].
Future<TimeOfDay?> showFieldTimePicker(
  BuildContext context, {
  required TimeOfDay? initial,
  required String title,
  required String cancelLabel,
  required String selectLabel,
  String amLabel = 'AM',
  String pmLabel = 'PM',
  int minuteStep = 5,
}) {
  final start = initial ?? TimeOfDay.now();
  var picked = TimeOfDay(
    hour: start.hour,
    minute: start.minute - start.minute % minuteStep,
  );
  return showFieldBottomSheet<TimeOfDay>(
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
                    label: selectLabel,
                    size: FieldButtonSize.md,
                    onPressed: () => Navigator.of(sheetContext).pop(picked),
                  ),
                ],
                child: FieldTimeWheel(
                  value: picked,
                  minuteStep: minuteStep,
                  amLabel: amLabel,
                  pmLabel: pmLabel,
                  onChanged: (t) => set(() => picked = t),
                ),
              ),
        ),
  );
}
