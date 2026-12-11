import 'package:flutter/widgets.dart';

import '../foundation/colors.dart';
import '../foundation/dimens.dart';
import '../foundation/icons.dart';
import '../foundation/typography.dart';
import 'pressable.dart';

enum FieldChipTone { success, warning, failed, neutral, count }

/// Small soft pill for status on cards ("Done", "Needs 2") and counts.
class FieldChip extends StatelessWidget {
  const FieldChip(
    this.label, {
    super.key,
    this.tone = FieldChipTone.neutral,
    this.icon,
  });

  final String label;
  final FieldChipTone tone;
  final String? icon;

  @override
  Widget build(BuildContext context) {
    final (bg, fg) = switch (tone) {
      FieldChipTone.success => (FieldColors.successSoft, FieldColors.success),
      FieldChipTone.warning => (FieldColors.warningSoft, FieldColors.warning),
      FieldChipTone.failed => (FieldColors.errorSoft, FieldColors.error),
      FieldChipTone.neutral => (
        FieldColors.surfaceSubtle,
        FieldColors.textTertiary,
      ),
      FieldChipTone.count => (FieldColors.warningSoft, FieldColors.textPrimary),
    };
    return Container(
      height: 20,
      constraints: BoxConstraints(
        minWidth: tone == FieldChipTone.count ? 32 : 0,
      ),
      padding: const EdgeInsets.symmetric(horizontal: FieldSpace.s2),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(FieldRadius.xl2),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          if (icon != null) ...[
            FieldIcon(icon!, size: 12, color: fg),
            const SizedBox(width: FieldSpace.s1),
          ],
          Text(
            label,
            maxLines: 1,
            style: FieldText.captionMedium.copyWith(color: fg),
          ),
        ],
      ),
    );
  }
}

/// Numbered disc on report step rows: white number on a solid warning disc.
class FieldStepNumberChip extends StatelessWidget {
  const FieldStepNumberChip(this.number, {super.key});

  final int number;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: 24,
      height: 24,
      alignment: Alignment.center,
      decoration: const BoxDecoration(
        color: FieldColors.warning,
        shape: BoxShape.circle,
      ),
      child: Text(
        '$number',
        style: FieldText.captionMedium.copyWith(
          color: FieldColors.textOnPrimary,
        ),
      ),
    );
  }
}

enum FieldTagTone { success, error, warning, disabled }

/// Solid 32px label, optionally removable (applied filters).
class FieldTag extends StatelessWidget {
  const FieldTag(
    this.label, {
    super.key,
    this.tone = FieldTagTone.disabled,
    this.onRemove,
    this.removeLabel,
  });

  final String label;
  final FieldTagTone tone;
  final VoidCallback? onRemove;

  /// Screen-reader name of the ✕, e.g. "Remove Success".
  final String? removeLabel;

  @override
  Widget build(BuildContext context) {
    final bg = switch (tone) {
      FieldTagTone.success => FieldColors.success,
      FieldTagTone.error => FieldColors.error,
      FieldTagTone.warning => FieldColors.warning,
      FieldTagTone.disabled => FieldColors.actionDisabled,
    };
    return Container(
      height: FieldSize.controlSm,
      padding: const EdgeInsets.symmetric(horizontal: FieldSpace.s3),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(FieldRadius.xs),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Text(
            label,
            style: FieldText.body6.copyWith(color: FieldColors.textOnPrimary),
          ),
          if (onRemove != null) ...[
            const SizedBox(width: FieldSpace.s2),
            FieldPressable(
              onTap: onRemove,
              semanticLabel: removeLabel ?? label,
              builder:
                  (_, __) => const FieldIcon(
                    FieldIcons.x,
                    size: FieldSize.iconSm,
                    color: FieldColors.textOnPrimary,
                  ),
            ),
          ],
        ],
      ),
    );
  }
}
