import 'package:flutter/material.dart';

import '../foundation/colors.dart';
import '../foundation/dimens.dart';
import '../foundation/icons.dart';
import '../foundation/typography.dart';
import 'pressable.dart';

/// White card of the Help Section and legal pages: round icon, bold title,
/// grey line, then [children].
class FieldHelpCard extends StatelessWidget {
  const FieldHelpCard({
    super.key,
    this.icon,
    this.title,
    this.body,
    this.children = const [],
    this.padding = const EdgeInsets.fromLTRB(FieldSpace.s3, FieldSpace.s4, FieldSpace.s3, FieldSpace.s4),
  });

  final String? icon;
  final String? title;
  final String? body;
  final List<Widget> children;
  final EdgeInsetsGeometry padding;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: padding,
      decoration: BoxDecoration(
        color: FieldColors.surface,
        borderRadius: BorderRadius.circular(FieldRadius.xl),
        border: Border.all(color: FieldColors.primary300, width: 0.5),
      ),
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        if (title != null)
          Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
            if (icon != null) ...[
              Container(
                width: 36,
                height: 36,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: FieldColors.primary50,
                  border: Border.all(color: FieldColors.primary100),
                ),
                alignment: Alignment.center,
                child: FieldIcon(icon!, size: 18, color: FieldColors.primary600),
              ),
              const SizedBox(width: FieldSpace.s2),
            ],
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                const SizedBox(height: FieldSpace.s1),
                Semantics(header: true, child: Text(title!, style: FieldText.body11)),
                if (body != null) ...[
                  const SizedBox(height: FieldSpace.s1),
                  Text(body!, style: FieldText.caption.copyWith(color: FieldColors.textSecondary)),
                ],
              ]),
            ),
          ]),
        ...children,
      ]),
    );
  }
}

/// Tinted button with a label and a blue value ("Toll-free Number: +91 …").
class FieldContactButton extends StatelessWidget {
  const FieldContactButton({super.key, required this.label, required this.value, this.onTap});

  final String label;
  final String value;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    return FieldPressable(
      onTap: onTap,
      semanticLabel: '$label $value',
      builder: (context, pressed) => Container(
        height: 41,
        margin: const EdgeInsets.only(top: FieldSpace.s4),
        padding: const EdgeInsets.symmetric(horizontal: 13),
        decoration: BoxDecoration(
          color: pressed ? FieldColors.primary100 : FieldColors.primary50,
          border: Border.all(color: FieldColors.primary300),
          borderRadius: BorderRadius.circular(FieldRadius.sm),
        ),
        alignment: AlignmentDirectional.centerStart,
        child: Text.rich(
          TextSpan(children: [
            TextSpan(text: '$label '),
            TextSpan(text: value, style: const TextStyle(color: FieldColors.primary600)),
          ]),
          style: FieldText.body9.copyWith(fontSize: 13),
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
        ),
      ),
    );
  }
}

/// Expandable rows for FAQs: (question, answer) pairs, one open at a time.
class FieldAccordion extends StatefulWidget {
  const FieldAccordion({super.key, required this.items, this.initiallyOpen});

  final List<(String, String)> items;
  final int? initiallyOpen;

  @override
  State<FieldAccordion> createState() => _FieldAccordionState();
}

class _FieldAccordionState extends State<FieldAccordion> {
  late int? _open = widget.initiallyOpen;

  @override
  Widget build(BuildContext context) {
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      for (var i = 0; i < widget.items.length; i++) _item(i, widget.items[i].$1, widget.items[i].$2),
    ]);
  }

  Widget _item(int i, String question, String answer) {
    final open = _open == i;
    return Container(
      margin: const EdgeInsets.only(top: FieldSpace.s3),
      decoration: BoxDecoration(
        color: FieldColors.bgPage,
        border: Border.all(color: FieldColors.borderDefault),
        borderRadius: BorderRadius.circular(FieldRadius.md),
      ),
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        Semantics(
          expanded: open,
          child: FieldPressable(
            onTap: () => setState(() => _open = open ? null : i),
            semanticLabel: question,
            builder: (context, pressed) => Padding(
              padding: const EdgeInsets.all(FieldSpace.s3),
              child: Row(children: [
                Expanded(child: Text(question, style: FieldText.body10)),
                const SizedBox(width: FieldSpace.s2),
                FieldIcon(open ? FieldIcons.chevronUp : FieldIcons.chevronDown, size: 20, color: FieldColors.primary600),
              ]),
            ),
          ),
        ),
        if (open)
          Padding(
            padding: const EdgeInsets.fromLTRB(FieldSpace.s3, 0, FieldSpace.s3, FieldSpace.s3),
            child: Text(answer, style: FieldText.caption.copyWith(color: FieldColors.textSecondary)),
          ),
      ]),
    );
  }
}

/// Kind of one line in a policy section.
enum FieldPolicyLineKind { paragraph, bullet, step }

/// One line of a policy section: a paragraph, a bullet or a numbered step,
/// with optional bullets under it ([children]).
class FieldPolicyLine {
  const FieldPolicyLine(this.text, {this.kind = FieldPolicyLineKind.paragraph, this.bold = false, this.children = const []});

  final String text;
  final FieldPolicyLineKind kind;
  final bool bold;
  final List<FieldPolicyLine> children;
}

/// One numbered section of a policy page.
class FieldPolicySection {
  const FieldPolicySection(this.heading, this.lines);

  final String heading;
  final List<FieldPolicyLine> lines;
}

/// Privacy Policy / Terms of Use card from the design: optional grey
/// [updated] line, then "1. Heading" (14/600) with 12/18 grey text under it.
class FieldPolicyDocument extends StatelessWidget {
  const FieldPolicyDocument({super.key, required this.sections, this.updated});

  final List<FieldPolicySection> sections;
  final String? updated;

  @override
  Widget build(BuildContext context) {
    final children = <Widget>[
      if (updated != null && updated!.isNotEmpty)
        Padding(
          padding: const EdgeInsets.only(bottom: FieldSpace.s1),
          child: Text(updated!, style: FieldText.caption.copyWith(color: FieldColors.textTertiary)),
        ),
    ];
    for (var i = 0; i < sections.length; i++) {
      final s = sections[i];
      children.add(
        Padding(
          padding: EdgeInsets.only(top: i == 0 && children.isEmpty ? 0 : FieldSpace.s4),
          child: Semantics(
            header: true,
            child: Text('${i + 1}. ${s.heading}', style: FieldText.body11.copyWith(color: FieldColors.textPrimary)),
          ),
        ),
      );
      var step = 0;
      for (final line in s.lines) {
        step = line.kind == FieldPolicyLineKind.step ? step + 1 : 0;
        children.add(_line(line, step: step, indent: 0));
      }
    }
    return FieldHelpCard(
      padding: const EdgeInsets.fromLTRB(FieldSpace.s4, FieldSpace.s4, FieldSpace.s4, FieldSpace.s5),
      children: children,
    );
  }

  Widget _line(FieldPolicyLine line, {required int step, required double indent}) {
    final style = (line.bold ? FieldText.captionSemibold : FieldText.caption).copyWith(color: FieldColors.textSecondary);
    final marker = switch (line.kind) {
      FieldPolicyLineKind.paragraph => null,
      FieldPolicyLineKind.bullet => '•',
      FieldPolicyLineKind.step => '$step.',
    };
    final text = Text(line.text, style: style);
    final row =
        marker == null
            ? text
            : Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                SizedBox(width: FieldSpace.s4, child: ExcludeSemantics(child: Text(marker, style: style))),
                Expanded(child: text),
              ],
            );
    return Padding(
      padding: EdgeInsets.only(top: FieldSpace.s1, left: indent),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          row,
          for (final c in line.children) _line(c, step: 0, indent: FieldSpace.s4),
        ],
      ),
    );
  }
}
