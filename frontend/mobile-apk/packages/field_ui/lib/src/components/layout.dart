import 'package:flutter/material.dart';

import '../foundation/colors.dart';
import '../foundation/dimens.dart';
import '../foundation/icons.dart';
import '../foundation/typography.dart';
import 'buttons.dart';
import 'pressable.dart';

/// Title row at the top of inner pages: small round back button, title
/// centred across the full row.
class FieldPageTitle extends StatelessWidget {
  const FieldPageTitle(this.title, {super.key, this.onBack, this.backLabel = 'Back', this.trailing});

  final String title;

  /// Null hides the back button.
  final VoidCallback? onBack;
  final String backLabel;
  final Widget? trailing;

  @override
  Widget build(BuildContext context) {
    return ConstrainedBox(
      constraints: const BoxConstraints(minHeight: FieldSize.controlMd),
      child: Stack(alignment: Alignment.center, children: [
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: FieldSize.controlMd),
          child: Semantics(
            header: true,
            child: Text(title, textAlign: TextAlign.center, style: FieldText.body7),
          ),
        ),
        if (onBack != null)
          PositionedDirectional(
            start: -10,
            child: FieldPressable(
              onTap: onBack,
              semanticLabel: backLabel,
              builder: (context, pressed) => SizedBox.square(
                dimension: FieldSize.controlMd,
                child: Center(
                  child: Container(
                    width: 20,
                    height: 20,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      color: pressed ? FieldColors.primary100 : FieldColors.surfaceSubtle,
                      border: Border.all(color: FieldColors.borderInput, width: 0.5),
                    ),
                    alignment: Alignment.center,
                    child: const FieldIcon(FieldIcons.chevronLeft, size: 14, color: FieldColors.textPrimary),
                  ),
                ),
              ),
            ),
          ),
        if (trailing != null) PositionedDirectional(end: 0, child: trailing!),
      ]),
    );
  }
}

/// List heading with an optional link on the right ("View all").
class FieldSectionHeading extends StatelessWidget {
  const FieldSectionHeading(this.title, {super.key, this.actionLabel, this.onAction});

  final String title;
  final String? actionLabel;
  final VoidCallback? onAction;

  @override
  Widget build(BuildContext context) {
    return ConstrainedBox(
      constraints: const BoxConstraints(minHeight: FieldSize.controlSm),
      child: Row(children: [
        Expanded(child: Semantics(header: true, child: Text(title, style: FieldText.body8))),
        if (actionLabel != null) FieldButton.tertiary(label: actionLabel!, onPressed: onAction),
      ]),
    );
  }
}

enum FieldTabsVariant { primary, secondary, header }

class FieldTabItem<T> {
  const FieldTabItem({required this.value, required this.label, this.count});

  final T value;
  final String label;

  /// Shown after the label as "(n)" when not null.
  final int? count;
}

/// Switches between views of the same list.
/// `header` is the two-tab switch on the blue band; it must sit right above
/// a `bgPage` area.
/// A strip wider than the screen scrolls on its own so the selected tab is
/// in view (centred where the ends allow), also when the list is swiped.
class FieldTabs<T> extends StatefulWidget {
  const FieldTabs({
    super.key,
    required this.items,
    required this.value,
    required this.onChanged,
    this.variant = FieldTabsVariant.primary,
    this.expand = false,
  });

  final List<FieldTabItem<T>> items;
  final T value;
  final ValueChanged<T> onChanged;
  final FieldTabsVariant variant;

  /// Primary/secondary: share the width equally instead of scrolling.
  final bool expand;

  @override
  State<FieldTabs<T>> createState() => _FieldTabsState<T>();
}

class _FieldTabsState<T> extends State<FieldTabs<T>> {
  final _scroll = ScrollController();
  final _rowKey = GlobalKey();
  final _tabKeys = <T, GlobalKey>{};

  List<FieldTabItem<T>> get items => widget.items;
  T get value => widget.value;
  ValueChanged<T> get onChanged => widget.onChanged;
  FieldTabsVariant get variant => widget.variant;
  bool get expand => widget.expand;
  bool get _scrolls => !expand && variant != FieldTabsVariant.header;

  @override
  void initState() {
    super.initState();
    _showSelected(animate: false);
  }

  @override
  void didUpdateWidget(covariant FieldTabs<T> oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.value != widget.value) _showSelected(animate: true);
  }

  @override
  void dispose() {
    _scroll.dispose();
    super.dispose();
  }

  /// After layout: slide the strip so the selected tab is centred, clamped to
  /// the strip's ends. Only the strip scrolls, never a page around it.
  void _showSelected({required bool animate}) {
    if (!_scrolls) return;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted || !_scroll.hasClients) return;
      final tab = _tabKeys[value]?.currentContext?.findRenderObject() as RenderBox?;
      final row = _rowKey.currentContext?.findRenderObject() as RenderBox?;
      if (tab == null || row == null || !tab.attached || !row.attached) return;
      final pos = _scroll.position;
      final left = tab.localToGlobal(Offset.zero, ancestor: row).dx;
      final target = (left + tab.size.width / 2 - pos.viewportDimension / 2).clamp(0.0, pos.maxScrollExtent);
      if ((target - pos.pixels).abs() < 1) return;
      if (animate) {
        _scroll.animateTo(target, duration: const Duration(milliseconds: 250), curve: Curves.easeOutCubic);
      } else {
        _scroll.jumpTo(target);
      }
    });
  }

  String _text(FieldTabItem<T> it) => it.count == null ? it.label : '${it.label} (${it.count})';

  @override
  Widget build(BuildContext context) {
    if (variant == FieldTabsVariant.header) return _header();
    final tabs = [
      for (final it in items)
        KeyedSubtree(key: _tabKeys.putIfAbsent(it.value, GlobalKey.new), child: _tab(it)),
    ];
    final row = Row(
      key: _rowKey,
      mainAxisSize: expand ? MainAxisSize.max : MainAxisSize.min,
      children: [
        for (var i = 0; i < tabs.length; i++) ...[
          if (i > 0 && variant == FieldTabsVariant.secondary) const SizedBox(width: FieldSpace.s1),
          expand ? Expanded(child: tabs[i]) : tabs[i],
        ],
      ],
    );
    final content = expand
        ? row
        : SingleChildScrollView(controller: _scroll, scrollDirection: Axis.horizontal, child: row);
    return Semantics(
      container: true,
      explicitChildNodes: true,
      child: variant == FieldTabsVariant.primary
          ? DecoratedBox(
              decoration: const BoxDecoration(
                border: Border(bottom: BorderSide(color: FieldColors.borderDefault)),
              ),
              child: content,
            )
          : content,
    );
  }

  Widget _tab(FieldTabItem<T> it) {
    final selected = it.value == value;
    return FieldPressable(
      onTap: () => onChanged(it.value),
      semanticLabel: _text(it),
      selected: selected,
      builder: (context, pressed) {
        final style = (selected ? FieldText.body11 : FieldText.body10).copyWith(
          color: selected ? FieldColors.primary600 : FieldColors.textTertiary,
        );
        if (variant == FieldTabsVariant.primary) {
          return Container(
            padding: const EdgeInsets.symmetric(horizontal: FieldSpace.s3, vertical: FieldSpace.s2),
            decoration: BoxDecoration(
              border: Border(
                bottom: BorderSide(color: selected ? FieldColors.primary600 : const Color(0x00000000), width: 2),
              ),
            ),
            child: Text(_text(it), textAlign: TextAlign.center, maxLines: 1, style: style),
          );
        }
        return Container(
          padding: const EdgeInsets.symmetric(horizontal: FieldSpace.s3, vertical: FieldSpace.s1),
          decoration: BoxDecoration(
            color: selected || pressed ? FieldColors.surfaceAccent : null,
            borderRadius: BorderRadius.circular(FieldRadius.full),
          ),
          child: Text(_text(it), textAlign: TextAlign.center, maxLines: 1, style: style),
        );
      },
    );
  }

  Widget _header() {
    return Container(
      color: FieldColors.headerBg,
      padding: const EdgeInsets.symmetric(horizontal: FieldSpace.s6),
      child: Row(children: [
        for (var i = 0; i < items.length; i++) ...[
          if (i > 0) const SizedBox(width: 17),
          Expanded(
            child: FieldPressable(
              onTap: () => onChanged(items[i].value),
              semanticLabel: _text(items[i]),
              selected: items[i].value == value,
              builder: (context, _) {
                final selected = items[i].value == value;
                return CustomPaint(
                  painter: selected ? const _HeaderTabPainter() : null,
                  child: SizedBox(
                    height: 39,
                    child: Center(
                      child: Text(
                        _text(items[i]),
                        maxLines: 1,
                        style: FieldText.body10.copyWith(
                          color: selected ? FieldColors.primary600 : FieldColors.primary50,
                        ),
                      ),
                    ),
                  ),
                );
              },
            ),
          ),
        ],
      ]),
    );
  }
}

/// The selected header tab: rounded top, S-curve feet that flare out about
/// 13.5px each side and merge into the page below. Path from the design.
class _HeaderTabPainter extends CustomPainter {
  const _HeaderTabPainter();

  static const _left = 13.42;
  static const _right = 13.92;

  @override
  void paint(Canvas canvas, Size size) {
    final path = Path()
      ..moveTo(11, 39)
      ..cubicTo(18.9532, 39, 24.4211, 34, 24.4211, 25)
      ..lineTo(24.4211, 13)
      ..cubicTo(24.4211, 5.8, 30.1871, 0, 37.345, 0)
      ..lineTo(166.576, 0)
      ..cubicTo(173.734, 0, 179.5, 5.8, 179.5, 13)
      ..lineTo(179.5, 25)
      ..cubicTo(179.5, 34, 185.067, 39, 193.418, 39)
      ..lineTo(193.418, 42)
      ..lineTo(11, 42)
      ..close();
    final width = size.width + _left + _right;
    canvas
      ..save()
      ..translate(-_left, 0)
      ..scale(width / 182.418, (size.height + 3) / 42)
      ..translate(-11, 0)
      ..drawPath(path, Paint()..color = FieldColors.bgPage)
      ..restore();
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}

enum FieldCardVariant { normal, accent, done }

/// White container for list items. [onTap] makes the whole card a button.
class FieldCard extends StatelessWidget {
  const FieldCard({
    super.key,
    required this.child,
    this.variant = FieldCardVariant.normal,
    this.onTap,
    this.semanticLabel,
    this.padding,
  });

  final Widget child;
  final FieldCardVariant variant;
  final VoidCallback? onTap;
  final String? semanticLabel;
  final EdgeInsetsGeometry? padding;

  @override
  Widget build(BuildContext context) {
    Widget card(bool pressed) => Container(
          padding: padding ??
              (variant == FieldCardVariant.accent
                  ? const EdgeInsets.symmetric(horizontal: FieldSpace.s3, vertical: FieldSpace.s4)
                  : const EdgeInsets.all(FieldSpace.s3)),
          decoration: BoxDecoration(
            color: variant == FieldCardVariant.done
                ? FieldColors.borderDefault
                : pressed
                    ? FieldColors.primary25
                    : FieldColors.surface,
            border: Border.all(
              color: (variant == FieldCardVariant.accent ? FieldColors.borderAccent : FieldColors.borderDefault)
                  .withValues(alpha: 0.5),
            ),
            borderRadius: BorderRadius.circular(FieldRadius.xl),
          ),
          child: child,
        );
    if (onTap == null) return card(false);
    return FieldPressable(onTap: onTap, semanticLabel: semanticLabel, builder: (_, pressed) => card(pressed));
  }
}

/// Card title (16/24 semibold) with an optional sub line (12/18 secondary).
class FieldCardTitle extends StatelessWidget {
  const FieldCardTitle(this.title, {super.key, this.subtitle});

  final String title;
  final String? subtitle;

  @override
  Widget build(BuildContext context) {
    return Column(crossAxisAlignment: CrossAxisAlignment.start, mainAxisSize: MainAxisSize.min, children: [
      Text(title, style: FieldText.body8),
      if (subtitle != null) Text(subtitle!, style: FieldText.caption.copyWith(color: FieldColors.textSecondary)),
    ]);
  }
}

/// Label / value pairs in two columns (12/18).
class FieldKeyValues extends StatelessWidget {
  const FieldKeyValues(this.pairs, {super.key});

  /// (label, value) in display order.
  final List<(String, String)> pairs;

  @override
  Widget build(BuildContext context) {
    return Table(
      // The label column fits its text but never takes more than half the
      // row: a long question wraps instead of squeezing the answer to one
      // letter a line.
      columnWidths: const {
        0: MinColumnWidth(IntrinsicColumnWidth(), FractionColumnWidth(0.5)),
        1: FlexColumnWidth(),
      },
      defaultVerticalAlignment: TableCellVerticalAlignment.top,
      children: [
        for (final (k, v) in pairs)
          TableRow(children: [
            Padding(
              padding: const EdgeInsetsDirectional.only(end: FieldSpace.s3, bottom: FieldSpace.s1),
              child: Text(k, style: FieldText.caption.copyWith(color: FieldColors.textSecondary)),
            ),
            Padding(
              padding: const EdgeInsets.only(bottom: FieldSpace.s1),
              child: Text(v, style: FieldText.captionMedium),
            ),
          ]),
      ],
    );
  }
}

/// Card grouping a form or list under an icon heading; optionally collapsible.
class FieldSectionCard extends StatefulWidget {
  const FieldSectionCard({
    super.key,
    required this.icon,
    required this.title,
    this.description,
    this.child,
    this.collapsible = false,
    this.initiallyOpen = true,
    this.trailing,
    this.expandLabel,
    this.divider = true,
    this.error = false,
  });

  /// Round icon before the title; null leaves it out (design photo cards).
  final String? icon;

  /// Line between the header and the body.
  final bool divider;

  /// Red border, as a report step marked Needs fix.
  final bool error;
  final String title;
  final String? description;
  final Widget? child;
  final bool collapsible;
  final bool initiallyOpen;

  /// Shown before the chevron (a chip such as "Needs fix").
  final Widget? trailing;

  /// Screen-reader hint for the header button.
  final String? expandLabel;

  @override
  State<FieldSectionCard> createState() => _FieldSectionCardState();
}

class _FieldSectionCardState extends State<FieldSectionCard> {
  late bool _open = widget.initiallyOpen;

  @override
  Widget build(BuildContext context) {
    final open = !widget.collapsible || _open;
    final head = Row(children: [
      if (widget.icon != null) ...[
      Container(
        width: 36,
        height: 36,
        decoration: BoxDecoration(
          shape: BoxShape.circle,
          color: FieldColors.primary50,
          border: Border.all(color: FieldColors.primary100),
        ),
        alignment: Alignment.center,
        child: FieldIcon(widget.icon!, size: FieldSize.iconSm, color: FieldColors.primary600),
      ),
      const SizedBox(width: FieldSpace.s2),
      ],
      Expanded(
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, mainAxisSize: MainAxisSize.min, children: [
          Text(widget.title, style: FieldText.body11),
          if (widget.description != null) ...[
            const SizedBox(height: FieldSpace.s1),
            Text(widget.description!, style: FieldText.caption.copyWith(color: FieldColors.textSecondary)),
          ],
        ]),
      ),
      if (widget.trailing != null) ...[const SizedBox(width: FieldSpace.s2), widget.trailing!],
      if (widget.collapsible) ...[
        const SizedBox(width: FieldSpace.s2),
        FieldIcon(open ? FieldIcons.chevronUp : FieldIcons.chevronDown, color: FieldColors.primary600),
      ],
    ]);

    return Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(horizontal: FieldSpace.s3, vertical: FieldSpace.s4),
      decoration: BoxDecoration(
        color: FieldColors.surface,
        border: Border.all(color: widget.error ? FieldColors.errorSoftBorder : FieldColors.borderAccent, width: 0.5),
        borderRadius: BorderRadius.circular(FieldRadius.xl),
      ),
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, mainAxisSize: MainAxisSize.min, children: [
        if (widget.collapsible)
          Semantics(
            expanded: open,
            hint: widget.expandLabel,
            child: FieldPressable(onTap: () => setState(() => _open = !_open), builder: (_, __) => head),
          )
        else
          head,
        if (open && widget.child != null) ...[
          if (widget.divider) ...[
            const SizedBox(height: FieldSpace.s3),
            const Divider(height: 1, thickness: 1, color: FieldColors.borderDefault),
            const SizedBox(height: FieldSpace.s3 + FieldSpace.s1),
          ] else
            const SizedBox(height: FieldSpace.s4),
          widget.child!,
        ],
      ]),
    );
  }
}
