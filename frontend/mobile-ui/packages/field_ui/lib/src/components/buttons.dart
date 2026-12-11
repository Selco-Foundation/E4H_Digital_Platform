import 'package:flutter/widgets.dart';

import '../foundation/colors.dart';
import '../foundation/dimens.dart';
import '../foundation/icons.dart';
import '../foundation/typography.dart';
import 'pressable.dart';
import 'progress.dart';

enum FieldButtonVariant { primary, secondary, tertiary }

enum FieldButtonSize { sm, md, lg }

/// Primary (filled), Secondary (outline) or Tertiary (text) action.
/// A null [onPressed] is the Disabled state; [processing] keeps the label and
/// adds a spinner.
class FieldButton extends StatelessWidget {
  const FieldButton({
    super.key,
    required this.label,
    required this.onPressed,
    this.variant = FieldButtonVariant.primary,
    this.size = FieldButtonSize.sm,
    this.processing = false,
    this.iconLeft,
    this.iconRight,
    this.fullWidth = false,
  });

  const FieldButton.secondary({
    super.key,
    required this.label,
    required this.onPressed,
    this.size = FieldButtonSize.sm,
    this.processing = false,
    this.iconLeft,
    this.iconRight,
    this.fullWidth = false,
  }) : variant = FieldButtonVariant.secondary;

  const FieldButton.tertiary({
    super.key,
    required this.label,
    required this.onPressed,
    this.size = FieldButtonSize.sm,
    this.processing = false,
    this.iconLeft,
    this.iconRight,
    this.fullWidth = false,
  }) : variant = FieldButtonVariant.tertiary;

  final String label;
  final VoidCallback? onPressed;
  final FieldButtonVariant variant;
  final FieldButtonSize size;
  final bool processing;

  /// FieldIcons name.
  final String? iconLeft;
  final String? iconRight;
  final bool fullWidth;

  @override
  Widget build(BuildContext context) {
    final (height, padding, radius, textStyle, iconSize) = switch (size) {
      FieldButtonSize.sm => (
        FieldSize.controlSm,
        FieldSpace.s3,
        FieldRadius.sm,
        FieldText.body11,
        FieldSize.iconSm,
      ),
      FieldButtonSize.md => (
        FieldSize.controlMd,
        FieldSpace.s4,
        FieldRadius.md,
        FieldText.body8,
        FieldSize.iconMd,
      ),
      FieldButtonSize.lg => (
        FieldSize.controlLg,
        FieldSpace.s6,
        FieldRadius.lg,
        FieldText.body5,
        FieldSize.iconMd,
      ),
    };
    final disabled = onPressed == null;

    return FieldPressable(
      onTap: disabled || processing ? null : onPressed,
      semanticLabel: label,
      builder: (context, pressed) {
        Color bg = const Color(0x00000000);
        Color? border;
        Color fg;
        var underline = false;
        switch (variant) {
          case FieldButtonVariant.primary:
            fg = FieldColors.textOnPrimary;
            bg =
                disabled
                    ? FieldColors.actionDisabled
                    : pressed
                    ? FieldColors.actionPrimaryPressed
                    : FieldColors.actionPrimary;
          case FieldButtonVariant.secondary:
            if (disabled) {
              bg = FieldColors.surface;
              border = FieldColors.actionDisabled;
              fg = FieldColors.actionDisabled;
            } else if (pressed) {
              bg = FieldColors.primary700;
              border = FieldColors.primary800;
              fg = FieldColors.textOnPrimary;
            } else {
              bg = FieldColors.surface;
              border = FieldColors.actionPrimary;
              fg = FieldColors.actionPrimary;
            }
          case FieldButtonVariant.tertiary:
            fg =
                disabled
                    ? FieldColors.actionDisabled
                    : pressed
                    ? FieldColors.actionPrimaryPressed
                    : FieldColors.actionPrimary;
            underline = pressed;
        }

        final children = <Widget>[
          if (processing)
            FieldSpinner(size: iconSize, color: fg)
          else if (iconLeft != null)
            FieldIcon(iconLeft!, size: iconSize, color: fg),
          Flexible(
            child: Text(
              label,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: textStyle.copyWith(
                color: fg,
                decoration: underline ? TextDecoration.underline : null,
                decorationColor: fg,
              ),
            ),
          ),
          if (iconRight != null)
            FieldIcon(iconRight!, size: iconSize, color: fg),
        ];

        return Container(
          height: height,
          width: fullWidth ? double.infinity : null,
          padding: EdgeInsets.symmetric(
            horizontal:
                variant == FieldButtonVariant.tertiary
                    ? FieldSpace.s1
                    : padding,
          ),
          decoration: BoxDecoration(
            color: bg,
            borderRadius: BorderRadius.circular(radius),
            border: border == null ? null : Border.all(color: border),
          ),
          child: Row(
            mainAxisSize: fullWidth ? MainAxisSize.max : MainAxisSize.min,
            mainAxisAlignment: MainAxisAlignment.center,
            children: _gap(children, FieldSpace.s2),
          ),
        );
      },
    );
  }
}

enum FieldIconButtonVariant { primary, secondary, tertiary, round }

enum FieldIconButtonSize { sm, md, lg }

/// Icon-only button. [label] is required: it is the screen-reader name.
/// The tap area is at least 44×44 ([FieldSize.touchTarget]) unless
/// [compactHitArea] is set (used where it must line up with a 36px input).
class FieldIconButton extends StatelessWidget {
  const FieldIconButton({
    super.key,
    required this.icon,
    required this.label,
    required this.onPressed,
    this.variant = FieldIconButtonVariant.tertiary,
    this.size = FieldIconButtonSize.md,
    this.processing = false,
    this.active = false,
    this.color,
    this.compactHitArea = false,
    this.badge,
  });

  /// Small count bubble on the top-right (e.g. applied filters). Hidden at 0.
  final int? badge;

  final String icon;
  final String label;
  final VoidCallback? onPressed;
  final FieldIconButtonVariant variant;
  final FieldIconButtonSize size;
  final bool processing;

  /// Round variant only: the selected look.
  final bool active;

  /// Overrides the icon colour (tertiary on a dark header, for example).
  final Color? color;
  final bool compactHitArea;

  @override
  Widget build(BuildContext context) {
    var (box, radius, iconSize) = switch (size) {
      FieldIconButtonSize.sm => (
        FieldSize.controlSm,
        FieldRadius.sm,
        FieldSize.iconSm,
      ),
      FieldIconButtonSize.md => (
        FieldSize.inputHeight,
        FieldRadius.md,
        FieldSize.iconMd,
      ),
      FieldIconButtonSize.lg => (
        FieldSize.controlMd,
        FieldRadius.lg,
        FieldSize.iconLg,
      ),
    };
    if (variant == FieldIconButtonVariant.round) {
      box = FieldSize.controlLg;
      radius = FieldRadius.full;
    }
    final disabled = onPressed == null;

    return FieldPressable(
      onTap: disabled || processing ? null : onPressed,
      semanticLabel: label,
      selected: variant == FieldIconButtonVariant.round ? active : null,
      builder: (context, pressed) {
        Color bg = const Color(0x00000000);
        Color? border;
        Color fg;
        switch (variant) {
          case FieldIconButtonVariant.primary:
            fg = FieldColors.textOnPrimary;
            bg =
                disabled
                    ? FieldColors.actionDisabled
                    : pressed
                    ? FieldColors.actionPrimaryPressed
                    : FieldColors.actionPrimary;
          case FieldIconButtonVariant.secondary:
            bg = FieldColors.surface;
            border =
                disabled
                    ? FieldColors.actionDisabled
                    : pressed
                    ? FieldColors.primary800
                    : FieldColors.actionPrimary;
            fg = border;
          case FieldIconButtonVariant.tertiary:
            fg =
                disabled
                    ? FieldColors.actionDisabled
                    : pressed
                    ? FieldColors.primary800
                    : (color ?? FieldColors.iconDefault);
          case FieldIconButtonVariant.round:
            bg =
                active || pressed
                    ? FieldColors.primary100
                    : FieldColors.surfaceSubtle;
            border =
                active || pressed
                    ? FieldColors.primary200
                    : FieldColors.borderDefault;
            fg =
                disabled ? FieldColors.actionDisabled : FieldColors.textPrimary;
        }
        if (color != null &&
            variant != FieldIconButtonVariant.tertiary &&
            !disabled) {
          fg = color!;
        }

        final visual = Container(
          width: box,
          height: box,
          alignment: Alignment.center,
          decoration: BoxDecoration(
            color: bg,
            borderRadius: BorderRadius.circular(radius),
            border: border == null ? null : Border.all(color: border),
          ),
          child:
              processing
                  ? FieldSpinner(size: iconSize, color: fg)
                  : FieldIcon(icon, size: iconSize, color: fg),
        );
        final withBadge =
            (badge ?? 0) <= 0
                ? visual
                : Stack(
                  clipBehavior: Clip.none,
                  children: [
                    visual,
                    Positioned(
                      top: -6,
                      right: -6,
                      child: Container(
                        constraints: const BoxConstraints(minWidth: 16),
                        height: 16,
                        padding: const EdgeInsets.symmetric(
                          horizontal: FieldSpace.s1,
                        ),
                        decoration: BoxDecoration(
                          color: FieldColors.primary500,
                          borderRadius: BorderRadius.circular(FieldRadius.full),
                          border: Border.all(
                            color: FieldColors.surface,
                            width: 1.5,
                          ),
                        ),
                        alignment: Alignment.center,
                        child: Text(
                          '$badge',
                          style: FieldText.captionSemibold.copyWith(
                            fontSize: 10,
                            height: 1,
                            color: FieldColors.textOnPrimary,
                          ),
                        ),
                      ),
                    ),
                  ],
                );
        if (compactHitArea || box >= FieldSize.touchTarget) return withBadge;
        return SizedBox.square(
          dimension: FieldSize.touchTarget,
          child: Center(child: withBadge),
        );
      },
    );
  }
}

List<Widget> _gap(List<Widget> items, double gap) {
  final out = <Widget>[];
  for (final w in items) {
    if (out.isNotEmpty) out.add(SizedBox(width: gap));
    out.add(w);
  }
  return out;
}
