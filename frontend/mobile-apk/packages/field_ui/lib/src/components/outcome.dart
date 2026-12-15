import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../foundation/colors.dart';
import '../foundation/dimens.dart';
import '../foundation/icons.dart';
import '../foundation/typography.dart';

/// Design sending ring (`.ring`): 100px circle, 7px track, percentage inside.
class FieldProgressRing extends StatelessWidget {
  const FieldProgressRing({super.key, required this.value, required this.label});

  /// 0..1.
  final double value;
  final String label;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      value: label,
      child: SizedBox.square(
        dimension: 100,
        child: CustomPaint(
          painter: _RingPainter(value.clamp(0, 1).toDouble()),
          child: Center(child: Text(label, style: FieldText.h6.copyWith(color: FieldColors.primary600))),
        ),
      ),
    );
  }
}

class _RingPainter extends CustomPainter {
  const _RingPainter(this.value);

  final double value;

  @override
  void paint(Canvas canvas, Size size) {
    const stroke = 7.0;
    final rect = Offset.zero & size;
    final arc = rect.deflate(stroke / 2);
    canvas.drawArc(
      arc,
      0,
      math.pi * 2,
      false,
      Paint()
        ..color = FieldColors.primary100
        ..style = PaintingStyle.stroke
        ..strokeWidth = stroke,
    );
    if (value > 0) {
      canvas.drawArc(
        arc,
        -math.pi / 2,
        math.pi * 2 * value,
        false,
        Paint()
          ..color = FieldColors.primary500
          ..style = PaintingStyle.stroke
          ..strokeCap = StrokeCap.round
          ..strokeWidth = stroke,
      );
    }
  }

  @override
  bool shouldRepaint(_RingPainter old) => old.value != value;
}

/// Big round result mark (`.okc`): green check or amber alert.
class FieldResultIcon extends StatelessWidget {
  const FieldResultIcon({super.key, this.success = true});

  final bool success;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: 100,
      height: 100,
      alignment: Alignment.center,
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        color: success ? FieldColors.successSoft : FieldColors.warningSoft,
      ),
      child: FieldIcon(
        success ? FieldIcons.circleCheckBig : FieldIcons.alertCircle,
        size: 56,
        color: success ? FieldColors.success : FieldColors.warning,
      ),
    );
  }
}

enum FieldTimelineState { done, now, waiting, pending }

class FieldTimelineItem {
  const FieldTimelineItem({required this.state, required this.title, required this.subtitle});

  final FieldTimelineState state;
  final String title;
  final String subtitle;
}

/// Design step timeline (`.tl`): dot, title and a short line per step; the
/// current or pending step sits on a light blue band.
class FieldTimeline extends StatelessWidget {
  const FieldTimeline({super.key, required this.items});

  final List<FieldTimelineItem> items;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        for (var i = 0; i < items.length; i++) _row(items[i], last: i == items.length - 1),
      ],
    );
  }

  Widget _row(FieldTimelineItem it, {required bool last}) {
    final highlight = it.state == FieldTimelineState.now || it.state == FieldTimelineState.pending;
    final titleColor = switch (it.state) {
      FieldTimelineState.done => FieldColors.neutral950,
      FieldTimelineState.waiting => FieldColors.neutral600,
      _ => FieldColors.primary600,
    };
    return Stack(
      children: [
        if (!last)
          Positioned(
            left: 23.5,
            top: 35,
            height: 40,
            child: CustomPaint(size: const Size(1, 40), painter: _DottedLinePainter()),
          ),
        Container(
          padding: const EdgeInsets.symmetric(horizontal: FieldSpace.s3, vertical: 10),
          decoration: BoxDecoration(
            color: highlight ? FieldColors.primary50 : null,
            borderRadius: BorderRadius.circular(FieldRadius.md),
          ),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              _dot(it.state),
              const SizedBox(width: FieldSpace.s3),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(it.title, style: FieldText.body11.copyWith(color: titleColor)),
                    const SizedBox(height: FieldSpace.s1),
                    Text(it.subtitle, style: FieldText.caption.copyWith(color: FieldColors.neutral500)),
                  ],
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }

  Widget _dot(FieldTimelineState s) {
    return Container(
      width: 24,
      height: 24,
      alignment: Alignment.center,
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        color: s == FieldTimelineState.done ? FieldColors.primary600 : FieldColors.neutral50,
        border: Border.all(
          color: switch (s) {
            FieldTimelineState.waiting => FieldColors.neutral400,
            _ => FieldColors.primary600,
          },
          width: s == FieldTimelineState.pending ? 2 : 1,
        ),
      ),
      child: switch (s) {
        FieldTimelineState.done => const FieldIcon(FieldIcons.check, size: 14, color: FieldColors.surface),
        FieldTimelineState.now => const SizedBox.square(
          dimension: 12,
          child: CircularProgressIndicator(strokeWidth: 1.5, color: FieldColors.primary600),
        ),
        FieldTimelineState.pending => Container(
          width: 12,
          height: 12,
          decoration: const BoxDecoration(shape: BoxShape.circle, color: FieldColors.primary600),
        ),
        FieldTimelineState.waiting => const SizedBox.shrink(),
      },
    );
  }
}

class _DottedLinePainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()
      ..strokeWidth = 1
      ..shader = const LinearGradient(
        begin: Alignment.topCenter,
        end: Alignment.bottomCenter,
        colors: [FieldColors.primary600, FieldColors.primary50],
        stops: [0.33, 1],
      ).createShader(Offset.zero & size);
    var y = 0.0;
    while (y < size.height) {
      canvas.drawLine(Offset(0.5, y), Offset(0.5, math.min(y + 2, size.height)), paint);
      y += 6;
    }
  }

  @override
  bool shouldRepaint(_DottedLinePainter old) => false;
}

/// Compact installation card on result screens (`.ic-card` + `.kv`): name,
/// place, and label/value rows on a light blue panel.
class FieldInstallationInfo extends StatelessWidget {
  const FieldInstallationInfo({super.key, required this.name, required this.place, this.details = const []});

  final String name;
  final String place;
  final List<(String, String)> details;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.fromLTRB(FieldSpace.s3, FieldSpace.s4, FieldSpace.s3, FieldSpace.s4),
      decoration: BoxDecoration(
        color: FieldColors.surface,
        border: Border.all(color: FieldColors.borderAccent, width: 0.5),
        borderRadius: BorderRadius.circular(FieldRadius.xl),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(name, style: FieldText.body9.copyWith(color: FieldColors.textPrimary)),
          if (place.isNotEmpty) ...[
            const SizedBox(height: FieldSpace.s1),
            Row(children: [
              const FieldIcon(FieldIcons.mapPin, size: 16, color: FieldColors.neutral600),
              const SizedBox(width: FieldSpace.s1),
              Expanded(child: Text(place, style: FieldText.caption.copyWith(color: FieldColors.neutral600))),
            ]),
          ],
          if (details.isNotEmpty) ...[
            const SizedBox(height: FieldSpace.s2),
            Container(
              width: double.infinity,
              padding: const EdgeInsets.all(FieldSpace.s3),
              decoration: BoxDecoration(color: FieldColors.primary50, borderRadius: BorderRadius.circular(FieldRadius.md)),
              child: Column(
                children: [
                  for (var i = 0; i < details.length; i++) ...[
                    if (i > 0) const SizedBox(height: FieldSpace.s2),
                    Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      Expanded(child: Text(details[i].$1, style: FieldText.caption.copyWith(color: FieldColors.neutral600))),
                      Expanded(child: Text(details[i].$2, style: FieldText.captionMedium.copyWith(color: FieldColors.textPrimary))),
                    ]),
                  ],
                ],
              ),
            ),
          ],
        ],
      ),
    );
  }
}

/// Centred column of the sending and result screens (`.mid`): [top] (ring or
/// result icon), title, message, then [content] and up to two buttons.
class FieldOutcomeView extends StatelessWidget {
  const FieldOutcomeView({
    super.key,
    required this.top,
    required this.title,
    required this.message,
    this.detail,
    this.content = const [],
    this.actions = const [],
  });

  final Widget top;
  final String title;
  final String message;

  /// Small extra line under the message (e.g. why it was not sent).
  final String? detail;
  final List<Widget> content;

  /// One full-width button, or two side by side.
  final List<Widget> actions;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Center(child: top),
        const SizedBox(height: 13),
        Text(title, textAlign: TextAlign.center, style: FieldText.h7.copyWith(color: FieldColors.textPrimary)),
        const SizedBox(height: FieldSpace.s3),
        Text(message, textAlign: TextAlign.center, style: FieldText.body9.copyWith(color: FieldColors.neutral700)),
        if (detail != null) ...[
          const SizedBox(height: FieldSpace.s2),
          Text(detail!, textAlign: TextAlign.center, style: FieldText.caption.copyWith(color: FieldColors.textSecondary)),
        ],
        if (content.isNotEmpty) ...[const SizedBox(height: FieldSpace.s6), ...content],
        if (actions.isNotEmpty) ...[
          const SizedBox(height: 28),
          if (actions.length == 1)
            actions.first
          else
            Row(children: [
              Expanded(child: actions[0]),
              const SizedBox(width: FieldSpace.s3),
              Expanded(child: actions[1]),
            ]),
        ],
      ],
    );
  }
}
