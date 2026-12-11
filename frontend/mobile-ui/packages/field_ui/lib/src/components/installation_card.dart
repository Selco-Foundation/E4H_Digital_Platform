import 'package:flutter/material.dart';

import '../foundation/colors.dart';
import '../foundation/dimens.dart';
import '../foundation/icons.dart';
import '../foundation/typography.dart';
import 'chips.dart';
import 'pressable.dart';
import 'progress.dart';

/// One installation in the Installations / Bookmarked lists: name, place,
/// status chip, bookmark, expand; when expanded the details panel, an
/// optional "Filled" bar and the actions.
class FieldInstallationCard extends StatelessWidget {
  const FieldInstallationCard({
    super.key,
    required this.title,
    required this.place,
    required this.statusLabel,
    required this.statusTone,
    required this.expanded,
    required this.onToggle,
    required this.expandLabel,
    required this.collapseLabel,
    this.bookmarked = false,
    this.bookmarkBusy = false,
    this.onBookmark,
    this.bookmarkLabel = 'Bookmark',
    this.removeBookmarkLabel = 'Remove bookmark',
    this.details = const [],
    this.progress,
    this.progressCaption,
    this.alert,
    this.actions = const [],
  });

  final String title;

  /// "District, Block"; hidden when empty.
  final String place;
  final String statusLabel;
  final FieldChipTone statusTone;
  final bool expanded;
  final VoidCallback onToggle;
  final String expandLabel;
  final String collapseLabel;
  final bool bookmarked;
  final bool bookmarkBusy;

  /// Null hides the bookmark button.
  final VoidCallback? onBookmark;
  final String bookmarkLabel;
  final String removeBookmarkLabel;

  /// (label, value) rows in the blue details panel.
  final List<(String, String)> details;

  /// 0..1 "Filled" bar, shown when expanded.
  final double? progress;
  final String? progressCaption;

  /// Red line under the place (e.g. the rejection reason).
  final String? alert;

  /// Buttons at the bottom when expanded: one full-width or two side by side.
  final List<Widget> actions;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(
        horizontal: FieldSpace.s3,
        vertical: FieldSpace.s4,
      ),
      decoration: BoxDecoration(
        color: FieldColors.surface,
        border: Border.all(color: FieldColors.primary300, width: 0.5),
        borderRadius: BorderRadius.circular(FieldRadius.xl),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        mainAxisSize: MainAxisSize.min,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Padding(
                      padding: const EdgeInsets.only(top: 1),
                      child: Text(title, style: FieldText.body10),
                    ),
                    if (place.isNotEmpty)
                      Row(
                        children: [
                          const FieldIcon(
                            FieldIcons.mapPin,
                            size: FieldSize.iconSm,
                            color: FieldColors.neutral600,
                          ),
                          const SizedBox(width: FieldSpace.s1),
                          Expanded(
                            child: Text(
                              place,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: FieldText.caption.copyWith(
                                color: FieldColors.neutral600,
                                height: 20 / 12,
                              ),
                            ),
                          ),
                        ],
                      ),
                  ],
                ),
              ),
              const SizedBox(width: FieldSpace.s2),
              Padding(
                padding: const EdgeInsets.only(top: 3),
                child: FieldChip(statusLabel, tone: statusTone),
              ),
              if (onBookmark != null)
                _CardIcon(
                  icon: bookmarkBusy ? null : FieldIcons.bookmark,
                  filled: bookmarked,
                  label: bookmarked ? removeBookmarkLabel : bookmarkLabel,
                  toggled: bookmarked,
                  onTap: bookmarkBusy ? null : onBookmark,
                ),
              _CardIcon(
                icon: expanded ? FieldIcons.chevronUp : FieldIcons.chevronDown,
                label: expanded ? collapseLabel : expandLabel,
                expanded: expanded,
                onTap: onToggle,
              ),
            ],
          ),
          if (alert != null)
            Padding(
              padding: const EdgeInsets.only(top: 6),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Padding(
                    padding: EdgeInsets.only(top: 2),
                    child: FieldIcon(
                      FieldIcons.alert,
                      size: 14,
                      color: FieldColors.error,
                    ),
                  ),
                  const SizedBox(width: 6),
                  Expanded(
                    child: Text(
                      alert!,
                      style: FieldText.caption.copyWith(
                        color: FieldColors.error,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          if (expanded) ...[
            if (details.isNotEmpty)
              Container(
                margin: const EdgeInsets.only(top: FieldSpace.s2),
                padding: const EdgeInsets.all(FieldSpace.s3),
                decoration: BoxDecoration(
                  color: FieldColors.primary50,
                  borderRadius: BorderRadius.circular(FieldRadius.md),
                ),
                child: Column(
                  children: [
                    for (var i = 0; i < details.length; i++)
                      Padding(
                        padding: EdgeInsets.only(
                          top: i == 0 ? 0 : FieldSpace.s2,
                        ),
                        child: Row(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Expanded(
                              child: Text(
                                details[i].$1,
                                style: FieldText.caption.copyWith(
                                  color: FieldColors.textSecondary,
                                ),
                              ),
                            ),
                            Expanded(
                              child: Text(
                                details[i].$2,
                                style: FieldText.captionMedium,
                              ),
                            ),
                          ],
                        ),
                      ),
                  ],
                ),
              ),
            if (progress != null) ...[
              const SizedBox(height: 11),
              FieldProgressBar(
                value: progress!.clamp(0.0, 1.0),
                caption: progressCaption,
              ),
            ],
            if (actions.isNotEmpty) ...[
              const SizedBox(height: FieldSpace.s4),
              if (actions.length == 1)
                actions.first
              else
                Row(
                  children: [
                    for (var i = 0; i < actions.length; i++) ...[
                      if (i > 0) const SizedBox(width: FieldSpace.s3),
                      Expanded(child: actions[i]),
                    ],
                  ],
                ),
            ],
          ],
        ],
      ),
    );
  }
}

class _CardIcon extends StatelessWidget {
  const _CardIcon({
    required this.icon,
    required this.label,
    required this.onTap,
    this.filled = false,
    this.toggled,
    this.expanded,
  });

  /// Null shows a spinner.
  final String? icon;
  final String label;
  final VoidCallback? onTap;
  final bool filled;
  final bool? toggled;
  final bool? expanded;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      toggled: toggled,
      expanded: expanded,
      child: FieldPressable(
        onTap: onTap,
        semanticLabel: label,
        builder:
            (context, pressed) => SizedBox(
              width: 32,
              height: FieldSize.touchTarget - 16,
              child: Center(
                child:
                    icon == null
                        ? const FieldSpinner(size: FieldSize.iconMd)
                        : Stack(
                          alignment: Alignment.center,
                          children: [
                            if (filled)
                              // The icon set is outline-only: fill the shape behind it.
                              const _BookmarkFill(),
                            FieldIcon(
                              icon!,
                              color:
                                  pressed
                                      ? FieldColors.primary800
                                      : FieldColors.primary600,
                            ),
                          ],
                        ),
              ),
            ),
      ),
    );
  }
}

class _BookmarkFill extends StatelessWidget {
  const _BookmarkFill();

  @override
  Widget build(BuildContext context) => const CustomPaint(
    size: Size.square(FieldSize.iconMd),
    painter: _BookmarkPainter(),
  );
}

class _BookmarkPainter extends CustomPainter {
  const _BookmarkPainter();

  @override
  void paint(Canvas canvas, Size size) {
    // Lucide bookmark path (24 grid): M19 21l-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z
    final s = size.width / 24;
    final p =
        Path()
          ..moveTo(19 * s, 21 * s)
          ..lineTo(12 * s, 17 * s)
          ..lineTo(5 * s, 21 * s)
          ..lineTo(5 * s, 5 * s)
          ..quadraticBezierTo(5 * s, 3 * s, 7 * s, 3 * s)
          ..lineTo(17 * s, 3 * s)
          ..quadraticBezierTo(19 * s, 3 * s, 19 * s, 5 * s)
          ..close();
    canvas.drawPath(p, Paint()..color = FieldColors.primary600);
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}
