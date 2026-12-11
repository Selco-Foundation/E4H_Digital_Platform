import 'package:flutter/widgets.dart';

import '../foundation/colors.dart';
import '../foundation/dimens.dart';
import '../foundation/icons.dart';
import '../foundation/typography.dart';
import 'pressable.dart';

/// Lays out control + label; the whole row is the hit area (min 44 tall in
/// lists via [dense] = false).
class _ControlRow extends StatelessWidget {
  const _ControlRow({
    required this.control,
    required this.label,
    required this.onTap,
    required this.disabled,
    required this.dense,
    this.checked,
    this.inMutuallyExclusiveGroup = false,
    this.isToggle = false,
    this.trailing = false,
  });

  final Widget control;
  final String? label;
  final VoidCallback? onTap;
  final bool disabled;
  final bool dense;
  final bool? checked;
  final bool inMutuallyExclusiveGroup;
  final bool isToggle;
  final bool trailing;

  @override
  Widget build(BuildContext context) {
    final text =
        label == null
            ? null
            : Text(
              label!,
              style: FieldText.body10.copyWith(
                color:
                    disabled
                        ? FieldColors.textDisabled
                        : FieldColors.textPrimary,
              ),
            );
    return Semantics(
      checked: isToggle ? null : checked,
      toggled: isToggle ? checked : null,
      inMutuallyExclusiveGroup: inMutuallyExclusiveGroup,
      enabled: !disabled,
      child: FieldPressable(
        isButton: false,
        onTap: disabled ? null : onTap,
        builder:
            (context, _) => ConstrainedBox(
              constraints: BoxConstraints(
                minHeight: dense ? 0 : FieldSize.touchTarget,
              ),
              child: Row(
                mainAxisSize: trailing ? MainAxisSize.max : MainAxisSize.min,
                children: [
                  if (trailing && text != null) Expanded(child: text),
                  if (!trailing) control,
                  if (text != null && !trailing) ...[
                    const SizedBox(width: FieldSpace.s2),
                    Flexible(child: text),
                  ],
                  if (trailing) ...[
                    const SizedBox(width: FieldSpace.s2),
                    control,
                  ],
                ],
              ),
            ),
      ),
    );
  }
}

/// Square multi-select. [value] null = indeterminate (needs [tristate]).
class FieldCheckbox extends StatelessWidget {
  const FieldCheckbox({
    super.key,
    required this.value,
    required this.onChanged,
    this.label,
    this.tristate = false,
    this.dense = false,
  });

  final bool? value;

  /// Null = inactive (disabled).
  final ValueChanged<bool>? onChanged;
  final String? label;
  final bool tristate;
  final bool dense;

  @override
  Widget build(BuildContext context) {
    final disabled = onChanged == null;
    final on = value != false;
    final color =
        disabled ? FieldColors.actionDisabled : FieldColors.actionPrimary;
    final box = Container(
      width: 16,
      height: 16,
      decoration: BoxDecoration(
        color: disabled || on ? color : FieldColors.surface,
        border: Border.all(color: color, width: 1.5),
        borderRadius: BorderRadius.circular(FieldRadius.xs),
      ),
      alignment: Alignment.center,
      child:
          !on
              ? null
              : FieldIcon(
                value == null ? FieldIcons.minus : FieldIcons.check,
                size: 12,
                color: FieldColors.textOnPrimary,
              ),
    );
    return _ControlRow(
      control: box,
      label: label,
      disabled: disabled,
      dense: dense,
      checked: value ?? false,
      onTap: () => onChanged?.call(!(value ?? false)),
    );
  }
}

/// Round single-select. Selected when [value] == [groupValue].
class FieldRadio<T> extends StatelessWidget {
  const FieldRadio({
    super.key,
    required this.value,
    required this.groupValue,
    required this.onChanged,
    this.label,
    this.dense = false,
  });

  final T value;
  final T? groupValue;
  final ValueChanged<T>? onChanged;
  final String? label;
  final bool dense;

  @override
  Widget build(BuildContext context) {
    final disabled = onChanged == null;
    final selected = value == groupValue;
    final ring =
        disabled ? FieldColors.actionDisabled : FieldColors.actionPrimary;
    final dot = Container(
      width: 16,
      height: 16,
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        color:
            disabled && !selected
                ? FieldColors.actionDisabled
                : FieldColors.surface,
        border: Border.all(color: ring, width: selected ? 4 : 1.5),
      ),
    );
    return _ControlRow(
      control: dot,
      label: label,
      disabled: disabled,
      dense: dense,
      checked: selected,
      inMutuallyExclusiveGroup: true,
      onTap: () => onChanged?.call(value),
    );
  }
}

/// On/off toggle for settings that apply right away.
class FieldSwitch extends StatelessWidget {
  const FieldSwitch({
    super.key,
    required this.value,
    required this.onChanged,
    this.label,
    this.labelFirst = false,
    this.dense = false,
  });

  final bool value;
  final ValueChanged<bool>? onChanged;
  final String? label;

  /// Label on the left and switch on the right, filling the row.
  final bool labelFirst;
  final bool dense;

  @override
  Widget build(BuildContext context) {
    final disabled = onChanged == null;
    final track = Opacity(
      opacity: disabled ? 0.45 : 1,
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 150),
        width: 29,
        height: 16,
        padding: const EdgeInsets.all(2),
        decoration: BoxDecoration(
          color: value ? FieldColors.actionPrimary : FieldColors.actionDisabled,
          borderRadius: BorderRadius.circular(FieldRadius.full),
        ),
        child: AnimatedAlign(
          duration: const Duration(milliseconds: 150),
          alignment:
              value
                  ? AlignmentDirectional.centerEnd
                  : AlignmentDirectional.centerStart,
          child: Container(
            width: 12,
            height: 12,
            decoration: const BoxDecoration(
              color: FieldColors.surface,
              shape: BoxShape.circle,
              boxShadow: FieldShadows.defaultShadow,
            ),
          ),
        ),
      ),
    );
    return _ControlRow(
      control: track,
      label: label,
      disabled: disabled,
      dense: dense,
      checked: value,
      isToggle: true,
      trailing: labelFirst,
      onTap: () => onChanged?.call(!value),
    );
  }
}
