import 'package:flutter/material.dart';

import '../components/buttons.dart';
import '../components/progress.dart';
import '../foundation/colors.dart';
import '../foundation/dimens.dart';
import '../foundation/icons.dart';
import '../foundation/typography.dart';

/// Texts of [FieldScanScreen], already translated.
class FieldScanStrings {
  const FieldScanStrings({
    required this.title,
    required this.close,
    required this.hint,
    required this.found,
    required this.searching,
    required this.codeLabel,
    required this.scanAgain,
    required this.use,
    this.manual,
  });

  /// "Scan the serial number"
  final String title;
  final String close;

  /// "Hold steady over the barcode on the label"
  final String hint;

  /// "Barcode found"
  final String found;

  /// "Looking for a barcode…"
  final String searching;

  /// "Serial number"
  final String codeLabel;
  final String scanAgain;

  /// "Use number"
  final String use;

  /// "Type the number": shown when [FieldScanScreen.onManual] is set.
  final String? manual;
}

/// Design barcode scanner: black camera screen with close and title, the
/// camera [preview] with a scan box and moving laser, a hint, and at the
/// bottom either "Looking for a barcode…" or the found code with
/// Scan again / Use number. The app supplies the camera preview and the
/// barcode reading. [message] replaces the preview (e.g. camera not available).
class FieldScanScreen extends StatelessWidget {
  const FieldScanScreen({
    super.key,
    required this.strings,
    required this.onClose,
    required this.onScanAgain,
    required this.onUse,
    this.preview,
    this.foundCode,
    this.message,
    this.onManual,
  });

  final FieldScanStrings strings;
  final VoidCallback onClose;
  final VoidCallback onScanAgain;
  final ValueChanged<String> onUse;
  final Widget? preview;
  final String? foundCode;
  final String? message;

  /// Opens manual entry (the app shows the input and returns the number).
  final VoidCallback? onManual;

  @override
  Widget build(BuildContext context) {
    final found = foundCode != null;
    return ColoredBox(
      color: FieldColors.cameraBg,
      child: SafeArea(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(FieldSpace.s1, 0, FieldSpace.s3, FieldSpace.s2),
              child: Row(
                children: [
                  FieldIconButton(
                    icon: FieldIcons.x,
                    label: strings.close,
                    color: FieldColors.textOnPrimary,
                    onPressed: onClose,
                  ),
                  const SizedBox(width: FieldSpace.s1),
                  Expanded(
                    child: Text(
                      strings.title,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: FieldText.body10.copyWith(color: FieldColors.textOnPrimary),
                    ),
                  ),
                ],
              ),
            ),
            Expanded(
              child: ColoredBox(
                color: FieldColors.cameraViewfinder,
                child: message != null
                    ? Center(
                        child: Padding(
                          padding: const EdgeInsets.all(FieldSpace.s6),
                          child: Text(
                            message!,
                            textAlign: TextAlign.center,
                            style: FieldText.body9.copyWith(color: FieldColors.textOnPrimary),
                          ),
                        ),
                      )
                    : Stack(
                        fit: StackFit.expand,
                        children: [
                          if (preview != null) ClipRect(child: preview),
                          LayoutBuilder(
                            builder: (context, c) => Stack(
                              children: [
                                Positioned(
                                  left: c.maxWidth * 0.12,
                                  right: c.maxWidth * 0.12,
                                  top: c.maxHeight * 0.31,
                                  height: c.maxHeight * 0.30,
                                  child: _ScanBox(found: found),
                                ),
                              ],
                            ),
                          ),
                          Positioned(
                            left: FieldSpace.s4,
                            right: FieldSpace.s4,
                            bottom: 14,
                            child: Center(
                              child: Container(
                                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                                decoration: BoxDecoration(
                                  color: FieldColors.cameraHintBg,
                                  borderRadius: BorderRadius.circular(14),
                                ),
                                child: Text(
                                  found ? strings.found : strings.hint,
                                  textAlign: TextAlign.center,
                                  style: FieldText.caption.copyWith(color: FieldColors.textOnPrimary),
                                ),
                              ),
                            ),
                          ),
                        ],
                      ),
              ),
            ),
            ConstrainedBox(
              constraints: const BoxConstraints(minHeight: 132),
              child: Padding(
                padding: const EdgeInsets.fromLTRB(FieldSpace.s5, 14, FieldSpace.s5, 22),
                child: Center(child: found ? _found(context) : _searching()),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _searching() {
    final manual = onManual != null && strings.manual != null
        ? FieldButton.secondary(
            label: strings.manual!,
            iconLeft: FieldIcons.edit,
            size: FieldButtonSize.md,
            fullWidth: true,
            onDark: true,
            onPressed: onManual,
          )
        : null;
    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (message == null)
          Row(
            mainAxisSize: MainAxisSize.min,
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              const FieldSpinner(size: 18, color: FieldColors.textOnPrimary),
              const SizedBox(width: 10),
              Text(strings.searching, style: FieldText.body9.copyWith(color: FieldColors.cameraTextSoft)),
            ],
          ),
        if (manual != null) ...[
          if (message == null) const SizedBox(height: FieldSpace.s4),
          manual,
        ],
      ],
    );
  }

  Widget _found(BuildContext context) {
    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Container(
          padding: const EdgeInsets.symmetric(horizontal: FieldSpace.s3, vertical: FieldSpace.s2),
          decoration: BoxDecoration(
            color: FieldColors.cameraCardBg,
            borderRadius: BorderRadius.circular(FieldRadius.md),
          ),
          child: Row(
            children: [
              const FieldIcon(FieldIcons.circleCheck, size: 18, color: FieldColors.scanFound),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(strings.codeLabel, style: FieldText.caption.copyWith(fontSize: 11, color: FieldColors.cameraTextMuted)),
                    Text(
                      foundCode!,
                      style: FieldText.body8.copyWith(fontSize: 18, letterSpacing: 1, color: FieldColors.textOnPrimary),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: FieldSpace.s3),
        Row(
          children: [
            Expanded(
              child: FieldButton.secondary(
                label: strings.scanAgain,
                iconLeft: FieldIcons.scan,
                size: FieldButtonSize.md,
                fullWidth: true,
                onDark: true,
                onPressed: onScanAgain,
              ),
            ),
            const SizedBox(width: FieldSpace.s3),
            Expanded(
              child: FieldButton(
                label: strings.use,
                size: FieldButtonSize.md,
                fullWidth: true,
                onPressed: () => onUse(foundCode!),
              ),
            ),
          ],
        ),
      ],
    );
  }
}

/// Four white corners (green once found) and, while searching, a red laser
/// moving up and down.
class _ScanBox extends StatefulWidget {
  const _ScanBox({required this.found});

  final bool found;

  @override
  State<_ScanBox> createState() => _ScanBoxState();
}

class _ScanBoxState extends State<_ScanBox> with SingleTickerProviderStateMixin {
  late final _laser = AnimationController(vsync: this, duration: const Duration(milliseconds: 1400))
    ..repeat(reverse: true);

  @override
  void dispose() {
    _laser.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final color = widget.found ? FieldColors.scanFound : FieldColors.textOnPrimary;
    Widget corner(Alignment a) => Align(
      alignment: a,
      child: CustomPaint(size: const Size(26, 26), painter: _CornerPainter(a, color)),
    );

    return Stack(
      children: [
        corner(Alignment.topLeft),
        corner(Alignment.topRight),
        corner(Alignment.bottomLeft),
        corner(Alignment.bottomRight),
        if (!widget.found)
          AnimatedBuilder(
            animation: _laser,
            builder: (context, _) => Align(
              alignment: Alignment(0, -0.84 + 1.68 * Curves.easeInOut.transform(_laser.value)),
              child: Container(
                height: 2,
                margin: const EdgeInsets.symmetric(horizontal: 6),
                decoration: BoxDecoration(
                  color: FieldColors.scanLaser,
                  boxShadow: [
                    BoxShadow(color: FieldColors.scanLaser.withValues(alpha: 0.7), blurRadius: 8, spreadRadius: 2),
                  ],
                ),
              ),
            ),
          ),
      ],
    );
  }
}

/// One rounded L-shaped corner of the scan box, 3px wide, radius 6.
class _CornerPainter extends CustomPainter {
  const _CornerPainter(this.corner, this.color);

  final Alignment corner;
  final Color color;

  @override
  void paint(Canvas canvas, Size size) {
    const w = 3.0;
    const r = 6.0;
    final paint = Paint()
      ..color = color
      ..style = PaintingStyle.stroke
      ..strokeWidth = w;
    // Drawn as the top-left corner, then mirrored for the others.
    canvas.save();
    if (corner.x > 0) {
      canvas.translate(size.width, 0);
      canvas.scale(-1, 1);
    }
    if (corner.y > 0) {
      canvas.translate(0, size.height);
      canvas.scale(1, -1);
    }
    const h = w / 2;
    final path = Path()
      ..moveTo(h, size.height)
      ..lineTo(h, r + h)
      ..arcToPoint(const Offset(r + h, h), radius: const Radius.circular(r))
      ..lineTo(size.width, h);
    canvas.drawPath(path, paint);
    canvas.restore();
  }

  @override
  bool shouldRepaint(_CornerPainter old) => old.color != color || old.corner != corner;
}
