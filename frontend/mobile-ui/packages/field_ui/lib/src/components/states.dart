import 'package:flutter/material.dart';

import '../foundation/colors.dart';
import '../foundation/dimens.dart';
import '../foundation/icons.dart';
import '../foundation/typography.dart';
import 'buttons.dart';
import 'progress.dart';

/// What a list shows when nothing matches or nothing exists yet.
class FieldEmptyState extends StatelessWidget {
  const FieldEmptyState({
    super.key,
    required this.title,
    this.body,
    this.icon = FieldIcons.inbox,
    this.actionLabel,
    this.onAction,
  });

  final String title;
  final String? body;
  final String icon;

  /// Only when it fixes the cause ("Clear search and filters").
  final String? actionLabel;
  final VoidCallback? onAction;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Container(
        constraints: const BoxConstraints(maxWidth: 327),
        padding: const EdgeInsets.symmetric(
          vertical: FieldSpace.s10,
          horizontal: FieldSpace.s6,
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              width: 48,
              height: 48,
              margin: const EdgeInsets.only(bottom: FieldSpace.s3),
              decoration: const BoxDecoration(
                color: FieldColors.primary50,
                shape: BoxShape.circle,
              ),
              alignment: Alignment.center,
              child: FieldIcon(
                icon,
                size: FieldSize.iconLg,
                color: FieldColors.actionPrimary,
              ),
            ),
            Text(title, textAlign: TextAlign.center, style: FieldText.body7),
            if (body != null)
              Padding(
                padding: const EdgeInsets.only(top: FieldSpace.s1),
                child: Text(
                  body!,
                  textAlign: TextAlign.center,
                  style: FieldText.body9.copyWith(
                    color: FieldColors.textTertiary,
                  ),
                ),
              ),
            if (actionLabel != null)
              Padding(
                padding: const EdgeInsets.only(top: FieldSpace.s3),
                child: FieldButton.tertiary(
                  label: actionLabel!,
                  onPressed: onAction,
                ),
              ),
          ],
        ),
      ),
    );
  }
}

enum FieldResultKind { success, error, progress }

/// Big status block at the top of a full-screen result.
/// Error is yellow on purpose: the report is saved, it just hasn't sent.
class FieldResultState extends StatelessWidget {
  const FieldResultState({
    super.key,
    required this.kind,
    required this.title,
    this.body,
    this.progress,
  }) : assert(kind != FieldResultKind.progress || progress != null);

  final FieldResultKind kind;
  final String title;
  final String? body;

  /// 0..1, for [FieldResultKind.progress].
  final double? progress;

  @override
  Widget build(BuildContext context) {
    final Widget tile = switch (kind) {
      FieldResultKind.success => _tile(
        FieldColors.successSoft,
        FieldIcons.check,
        FieldColors.success,
      ),
      FieldResultKind.error => _tile(
        FieldColors.warningSoft,
        FieldIcons.alert,
        FieldColors.warning,
      ),
      FieldResultKind.progress => SizedBox.square(
        dimension: 100,
        child: Stack(
          fit: StackFit.expand,
          children: [
            CircularProgressIndicator(
              value: progress,
              strokeWidth: 8,
              color: FieldColors.primary600,
              backgroundColor: FieldColors.primary100,
              strokeCap: StrokeCap.round,
            ),
            Center(
              child: Text(
                '${((progress ?? 0) * 100).round()}%',
                style: FieldText.h6.copyWith(color: FieldColors.primary600),
              ),
            ),
          ],
        ),
      ),
    };
    return Semantics(
      liveRegion: true,
      child: Container(
        constraints: const BoxConstraints(maxWidth: 327),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            tile,
            const SizedBox(height: FieldSpace.s3),
            Text(title, textAlign: TextAlign.center, style: FieldText.h7),
            if (body != null) ...[
              const SizedBox(height: FieldSpace.s3),
              Text(
                body!,
                textAlign: TextAlign.center,
                style: FieldText.body9.copyWith(color: FieldColors.neutral700),
              ),
            ],
          ],
        ),
      ),
    );
  }

  Widget _tile(Color bg, String icon, Color fg) => Container(
    width: 100,
    height: 100,
    decoration: BoxDecoration(color: bg, shape: BoxShape.circle),
    alignment: Alignment.center,
    child: FieldIcon(icon, size: 68, color: fg),
  );
}

enum FieldStepState { done, current, pending, waiting }

class FieldStatusStep {
  const FieldStatusStep({
    required this.title,
    required this.state,
    this.detail,
  });

  final String title;
  final FieldStepState state;

  /// e.g. "Photo 9 of 17", "Waiting".
  final String? detail;
}

/// Vertical checklist under a [FieldResultState].
class FieldStatusSteps extends StatelessWidget {
  const FieldStatusSteps({super.key, required this.steps});

  final List<FieldStatusStep> steps;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      mainAxisSize: MainAxisSize.min,
      children: [
        for (var i = 0; i < steps.length; i++) ...[
          if (i > 0)
            const Padding(
              padding: EdgeInsetsDirectional.only(start: 10 + 11.5),
              child: Align(
                alignment: AlignmentDirectional.centerStart,
                child: CustomPaint(size: Size(1, 12), painter: _DashPainter()),
              ),
            ),
          _row(steps[i]),
        ],
      ],
    );
  }

  Widget _row(FieldStatusStep s) {
    final highlighted =
        s.state == FieldStepState.current || s.state == FieldStepState.pending;
    final Widget marker = switch (s.state) {
      FieldStepState.done => Container(
        width: 24,
        height: 24,
        decoration: const BoxDecoration(
          color: FieldColors.primary600,
          shape: BoxShape.circle,
        ),
        alignment: Alignment.center,
        child: const FieldIcon(
          FieldIcons.check,
          size: FieldSize.iconSm,
          color: FieldColors.primary50,
        ),
      ),
      FieldStepState.current => Container(
        width: 24,
        height: 24,
        decoration: BoxDecoration(
          shape: BoxShape.circle,
          border: Border.all(color: FieldColors.primary600),
        ),
        alignment: Alignment.center,
        child: const FieldSpinner(size: 16, strokeWidth: 1.5),
      ),
      FieldStepState.pending => Container(
        width: 24,
        height: 24,
        decoration: BoxDecoration(
          shape: BoxShape.circle,
          color: FieldColors.surface,
          border: Border.all(color: FieldColors.primary600, width: 7),
        ),
      ),
      FieldStepState.waiting => Container(
        width: 24,
        height: 24,
        decoration: BoxDecoration(
          shape: BoxShape.circle,
          border: Border.all(color: FieldColors.neutral400, width: 1.5),
        ),
      ),
    };
    final titleColor = switch (s.state) {
      FieldStepState.done => FieldColors.textPrimary,
      FieldStepState.current ||
      FieldStepState.pending => FieldColors.primary600,
      FieldStepState.waiting => FieldColors.textSecondary,
    };
    return Semantics(
      container: true,
      child: Container(
        constraints: const BoxConstraints(minHeight: 66),
        padding: const EdgeInsets.symmetric(
          horizontal: 10,
          vertical: FieldSpace.s3,
        ),
        decoration: BoxDecoration(
          color: highlighted ? FieldColors.surfaceAccent : null,
          borderRadius: BorderRadius.circular(FieldRadius.md),
        ),
        child: Row(
          children: [
            marker,
            const SizedBox(width: FieldSpace.s3),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(
                    s.title,
                    style: FieldText.body11.copyWith(color: titleColor),
                  ),
                  if (s.detail != null)
                    Text(
                      s.detail!,
                      style: FieldText.caption.copyWith(
                        color: FieldColors.textTertiary,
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

class _DashPainter extends CustomPainter {
  const _DashPainter();

  @override
  void paint(Canvas canvas, Size size) {
    final p =
        Paint()
          ..color = FieldColors.primary600
          ..strokeWidth = 1;
    for (double y = 0; y < size.height; y += 4) {
      canvas.drawLine(
        Offset(0.5, y),
        Offset(0.5, (y + 2).clamp(0, size.height)),
        p,
      );
    }
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}
