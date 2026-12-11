import 'package:flutter/material.dart';

import '../foundation/colors.dart';
import '../foundation/dimens.dart';
import '../foundation/icons.dart';
import '../foundation/typography.dart';
import 'buttons.dart';
import 'pressable.dart';

/// Summary tile on the blue Home band ("Due Installations"). Use only on
/// `headerBg`. [full] is the one-role version spanning the width.
class FieldDueCard extends StatelessWidget {
  const FieldDueCard({
    super.key,
    required this.label,
    required this.icon,
    required this.count,
    required this.onTap,
    this.full = false,
  });

  final String label;
  final String icon;

  /// Null shows a dash (still loading).
  final int? count;
  final VoidCallback? onTap;
  final bool full;

  @override
  Widget build(BuildContext context) {
    return FieldPressable(
      onTap: onTap,
      semanticLabel: '$label ${count ?? ''}',
      builder:
          (context, pressed) => Container(
            height: 101,
            padding: const EdgeInsets.all(FieldSpace.s3),
            decoration: BoxDecoration(
              color:
                  pressed
                      ? FieldColors.primary400.withValues(alpha: 0.45)
                      : FieldColors.dueCard,
              border: Border.all(color: FieldColors.dueCardBorder),
              borderRadius: BorderRadius.circular(FieldRadius.xl),
            ),
            child: Stack(
              children: [
                Padding(
                  padding: const EdgeInsetsDirectional.only(end: 44),
                  child: Text(
                    label,
                    maxLines: full ? 1 : 2,
                    overflow: TextOverflow.ellipsis,
                    style: FieldText.caption.copyWith(
                      color: FieldColors.textOnPrimary,
                    ),
                  ),
                ),
                PositionedDirectional(
                  top: 0,
                  end: 0,
                  child: Container(
                    width: 36,
                    height: 36,
                    decoration: const BoxDecoration(
                      color: FieldColors.primary400,
                      shape: BoxShape.circle,
                    ),
                    alignment: Alignment.center,
                    child: FieldIcon(icon, color: FieldColors.textOnPrimary),
                  ),
                ),
                PositionedDirectional(
                  start: 0,
                  bottom: 0,
                  child: Text(
                    count?.toString() ?? '–',
                    style: FieldText.h6.copyWith(
                      color: FieldColors.textOnPrimary,
                    ),
                  ),
                ),
                const PositionedDirectional(
                  end: 0,
                  bottom: 7,
                  child: FieldIcon(
                    FieldIcons.chevronRight,
                    color: FieldColors.textOnPrimary,
                  ),
                ),
              ],
            ),
          ),
    );
  }
}

enum FieldStatusTone { primary, success, warning, error }

/// "Needs your attention" row on Home: tinted icon, label, count pill.
class FieldStatusCard extends StatelessWidget {
  const FieldStatusCard({
    super.key,
    required this.label,
    required this.icon,
    required this.count,
    required this.onTap,
    this.tone = FieldStatusTone.primary,
  });

  final String label;
  final String icon;

  /// Null shows a dash (still loading).
  final int? count;
  final VoidCallback? onTap;
  final FieldStatusTone tone;

  @override
  Widget build(BuildContext context) {
    final (bg, fg) = switch (tone) {
      FieldStatusTone.primary => (
        FieldColors.primary50,
        FieldColors.primary600,
      ),
      FieldStatusTone.success => (FieldColors.successSoft, FieldColors.success),
      FieldStatusTone.warning => (FieldColors.warningSoft, FieldColors.warning),
      FieldStatusTone.error => (FieldColors.errorSoft, FieldColors.error),
    };
    return FieldPressable(
      onTap: onTap,
      semanticLabel: '$label ${count ?? ''}',
      builder:
          (context, pressed) => Container(
            height: 60,
            padding: const EdgeInsets.symmetric(horizontal: FieldSpace.s3),
            decoration: BoxDecoration(
              color: pressed ? FieldColors.primary25 : FieldColors.surface,
              border: Border.all(color: FieldColors.borderDefault, width: 0.5),
              borderRadius: BorderRadius.circular(FieldRadius.xl),
            ),
            child: Row(
              children: [
                Container(
                  width: 36,
                  height: 36,
                  decoration: BoxDecoration(color: bg, shape: BoxShape.circle),
                  alignment: Alignment.center,
                  child: FieldIcon(icon, size: FieldSize.iconSm, color: fg),
                ),
                const SizedBox(width: FieldSpace.s2),
                Expanded(child: Text(label, style: FieldText.body10)),
                Container(
                  constraints: const BoxConstraints(minWidth: 32),
                  height: 20,
                  padding: const EdgeInsets.symmetric(
                    horizontal: FieldSpace.s2,
                  ),
                  decoration: BoxDecoration(
                    color: bg,
                    borderRadius: BorderRadius.circular(FieldRadius.lg),
                  ),
                  alignment: Alignment.center,
                  child: Text(
                    count?.toString() ?? '–',
                    style: FieldText.captionMedium.copyWith(color: fg),
                  ),
                ),
              ],
            ),
          ),
    );
  }
}

/// "Continue where you left" card for a report left halfway.
class FieldResumeCard extends StatelessWidget {
  const FieldResumeCard({
    super.key,
    required this.title,
    required this.subtitle,
    required this.step,
    required this.total,
    required this.stepCaption,
    required this.continueLabel,
    required this.onContinue,
  });

  final String title;

  /// "You were filling a report for …".
  final String subtitle;
  final int step;
  final int total;

  /// "Step 4 of 7", already translated.
  final String stepCaption;
  final String continueLabel;
  final VoidCallback? onContinue;

  @override
  Widget build(BuildContext context) {
    final value = total == 0 ? 0.0 : (step / total).clamp(0.0, 1.0);
    return Container(
      padding: const EdgeInsets.symmetric(
        horizontal: FieldSpace.s3,
        vertical: FieldSpace.s4,
      ),
      decoration: BoxDecoration(
        color: FieldColors.surfaceAccent,
        border: Border.all(color: FieldColors.primary200),
        borderRadius: BorderRadius.circular(FieldRadius.xl),
      ),
      clipBehavior: Clip.antiAlias,
      child: Stack(
        clipBehavior: Clip.none,
        children: [
          PositionedDirectional(
            top: -46,
            end: -30,
            child: Container(
              width: 96,
              height: 96,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                color: FieldColors.primary100.withValues(alpha: 0.6),
              ),
            ),
          ),
          Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(
                title,
                style: FieldText.body11.copyWith(color: FieldColors.primary700),
              ),
              const SizedBox(height: FieldSpace.s1),
              Text(
                subtitle,
                style: FieldText.caption.copyWith(
                  color: FieldColors.textSecondary,
                ),
              ),
              const SizedBox(height: FieldSpace.s3),
              Row(
                crossAxisAlignment: CrossAxisAlignment.end,
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        Row(
                          children: [
                            Expanded(
                              child: Text(
                                stepCaption,
                                style: FieldText.caption.copyWith(
                                  color: FieldColors.textSecondary,
                                ),
                              ),
                            ),
                            Text(
                              '${(value * 100).round()}%',
                              style: FieldText.captionMedium,
                            ),
                          ],
                        ),
                        const SizedBox(height: FieldSpace.s2),
                        ClipRRect(
                          borderRadius: BorderRadius.circular(FieldRadius.xs),
                          child: LinearProgressIndicator(
                            value: value,
                            minHeight: 8,
                            backgroundColor: FieldColors.surface,
                            color: FieldColors.primary600,
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(width: FieldSpace.s5),
                  FieldButton(label: continueLabel, onPressed: onContinue),
                ],
              ),
            ],
          ),
        ],
      ),
    );
  }
}
