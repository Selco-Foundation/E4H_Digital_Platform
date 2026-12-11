import 'package:flutter/material.dart';

import '../foundation/colors.dart';
import '../foundation/dimens.dart';
import '../foundation/typography.dart';

/// Small rotating spinner used inside buttons and status rows.
class FieldSpinner extends StatelessWidget {
  const FieldSpinner({
    super.key,
    this.size = FieldSize.iconMd,
    this.color = FieldColors.primary600,
    this.strokeWidth = 2,
  });

  final double size;
  final Color color;
  final double strokeWidth;

  @override
  Widget build(BuildContext context) {
    return SizedBox.square(
      dimension: size,
      child: Padding(
        padding: EdgeInsets.all(size / 10),
        child: CircularProgressIndicator(
          strokeWidth: strokeWidth,
          color: color,
          strokeCap: StrokeCap.round,
        ),
      ),
    );
  }
}

/// Labelled 8px bar: caption left, percentage right. Pass the real ratio.
class FieldProgressBar extends StatelessWidget {
  const FieldProgressBar({
    super.key,
    required this.value,
    this.caption,
    this.onDark = false,
    this.trackHeight = 8,
  }) : assert(value >= 0 && value <= 1);

  /// 0..1
  final double value;

  /// Left text, e.g. "Completed". Null hides the meta row.
  final String? caption;
  final bool onDark;
  final double trackHeight;

  @override
  Widget build(BuildContext context) {
    final percent = (value * 100).round();
    final textColor =
        onDark ? FieldColors.textOnPrimary : FieldColors.textSecondary;
    final strongColor =
        onDark ? FieldColors.textOnPrimary : FieldColors.textPrimary;
    return Semantics(
      label: caption,
      value: '$percent%',
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        mainAxisSize: MainAxisSize.min,
        children: [
          if (caption != null) ...[
            Row(
              children: [
                Expanded(
                  child: Text(
                    caption!,
                    style: FieldText.caption.copyWith(color: textColor),
                  ),
                ),
                Text(
                  '$percent%',
                  style: FieldText.captionMedium.copyWith(color: strongColor),
                ),
              ],
            ),
            const SizedBox(height: FieldSpace.s2),
          ],
          ClipRRect(
            borderRadius: BorderRadius.circular(FieldRadius.xs),
            child: SizedBox(
              height: trackHeight,
              child: Stack(
                fit: StackFit.expand,
                children: [
                  ColoredBox(
                    color:
                        onDark
                            ? Colors.white.withValues(alpha: 0.3)
                            : FieldColors.progressTrack,
                  ),
                  FractionallySizedBox(
                    alignment: AlignmentDirectional.centerStart,
                    widthFactor: value,
                    child: DecoratedBox(
                      decoration: BoxDecoration(
                        color:
                            onDark
                                ? FieldColors.surface
                                : FieldColors.progressFill,
                        borderRadius: BorderRadius.circular(FieldRadius.xs),
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

/// Fixed-order flow progress: the percentage is computed from [step]/[total]
/// so the caption and number never disagree.
class FieldStepper extends StatelessWidget {
  const FieldStepper({
    super.key,
    required this.step,
    required this.total,
    required this.caption,
    this.onDark = false,
  }) : assert(total > 0 && step >= 0 && step <= total);

  final int step;
  final int total;

  /// Already-translated, e.g. "Completed" or "Step 2 of 5".
  final String caption;
  final bool onDark;

  @override
  Widget build(BuildContext context) =>
      FieldProgressBar(value: step / total, caption: caption, onDark: onDark);
}
