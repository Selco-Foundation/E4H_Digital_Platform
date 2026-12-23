import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../foundation/colors.dart';
import '../foundation/theme.dart';
import '../foundation/typography.dart';

/// White splash, then a blue circle wipes the screen and [onFinished] fires.
/// With the brand's [FieldSplashParts] (final prototype, 4.35 s): the panels
/// are revealed, the "+" pops in, the mark slides left as the wordmark wipes
/// in, then "Powered by …". Without them the splash logo grows in.
class FieldSplashScreen extends StatefulWidget {
  const FieldSplashScreen({
    super.key,
    required this.onFinished,
    this.poweredByLabel = 'Powered by',
    this.duration = const Duration(milliseconds: 4350),
  });

  final VoidCallback onFinished;

  /// Already translated; the brand's `poweredBy` name follows it in bold.
  final String poweredByLabel;
  final Duration duration;

  @override
  State<FieldSplashScreen> createState() => _FieldSplashScreenState();
}

class _FieldSplashScreenState extends State<FieldSplashScreen> with SingleTickerProviderStateMixin {
  late final AnimationController _c = AnimationController(vsync: this, duration: widget.duration)
    ..forward().whenComplete(() {
      if (mounted) widget.onFinished();
    });

  // Phases as fractions of the run, from the prototype's milliseconds
  // (4350 in all): t(ms) / 4350.
  static const _ease = Cubic(.2, .7, .2, 1);
  static double _f(int ms) => ms / 4350;
  late final _logo = CurvedAnimation(parent: _c, curve: Interval(0, _f(1500), curve: _ease));
  late final _panels = CurvedAnimation(parent: _c, curve: Interval(0, _f(675), curve: _ease));
  late final _plus = CurvedAnimation(parent: _c, curve: Interval(_f(550), _f(1250)));
  late final _slide = CurvedAnimation(parent: _c, curve: Interval(_f(1500), _f(2300), curve: const Cubic(.4, 0, .2, 1)));
  late final _text = CurvedAnimation(parent: _c, curve: Interval(_f(1800), _f(2500), curve: _ease));
  late final _byIn = CurvedAnimation(parent: _c, curve: Interval(_f(2700), _f(3100), curve: _ease));
  late final _byOut = CurvedAnimation(parent: _c, curve: Interval(_f(3500), _f(3800), curve: _ease));
  late final _wipe = CurvedAnimation(parent: _c, curve: Interval(_f(3500), _f(4300), curve: const Cubic(.45, 0, .55, 1)));

  /// The "+": scale 0 → 1.15 (70 %) → 1, turning from -90°, fading in.
  Widget _plusLayer(FieldSplashParts p) {
    final t = _ease.transform(_plus.value);
    final scale = t < 0.7 ? 1.15 * (t / 0.7) : 1.15 - 0.15 * ((t - 0.7) / 0.3);
    final turn = t < 0.7 ? -math.pi / 2 * (1 - t / 0.7) : 0.0;
    return Opacity(
      opacity: (t / 0.7).clamp(0.0, 1.0),
      child: Transform(
        alignment: p.plusOrigin,
        transform: Matrix4.identity()
          ..scale(scale, scale)
          ..rotateZ(turn),
        child: p.plus,
      ),
    );
  }

  Widget _animatedLogo(FieldSplashParts p) {
    // Starts with the mark centred, ends with the whole logo centred.
    final shift = p.width / 2 - p.markWidth / 2;
    return Transform.translate(
      offset: Offset(shift * (1 - _slide.value), 0),
      child: SizedBox(
        width: p.width,
        height: p.height,
        child: Stack(fit: StackFit.expand, children: [
          ClipRect(clipper: _Reveal(0, 0.27 * _panels.value), child: p.panels),
          if (_plus.value > 0) _plusLayer(p),
          if (_text.value > 0)
            Opacity(
              opacity: _text.value,
              child: ClipRect(clipper: _Reveal(p.textStart, _text.value), child: p.text),
            ),
        ]),
      ),
    );
  }

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final brand = FieldBrandScope.maybeOf(context);
    final size = MediaQuery.sizeOf(context);
    final maxR = size.longestSide * 1.2;
    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: SystemUiOverlayStyle.dark.copyWith(statusBarColor: const Color(0x00000000)),
      child: Scaffold(
        backgroundColor: FieldColors.surface,
        body: AnimatedBuilder(
          animation: _c,
          builder: (context, _) => Stack(fit: StackFit.expand, children: [
            if (brand?.splashParts case final parts?)
              Center(
                child: Semantics(
                  label: brand?.appName,
                  image: true,
                  child: ExcludeSemantics(child: _animatedLogo(parts)),
                ),
              )
            else
            Center(
              child: Opacity(
                opacity: _logo.value,
                child: Transform.scale(
                  scale: 0.85 + 0.15 * _logo.value,
                  child: SizedBox(
                    width: 220,
                    child: Semantics(
                      label: brand?.appName,
                      image: true,
                      child: ExcludeSemantics(child: brand?.splashLogo ?? brand?.logoStacked ?? const SizedBox()),
                    ),
                  ),
                ),
              ),
            ),
            if (brand?.poweredBy != null)
              Positioned(
                left: 0,
                right: 0,
                bottom: 48 + MediaQuery.paddingOf(context).bottom,
                child: Opacity(
                  opacity: (_byIn.value - _byOut.value).clamp(0.0, 1.0),
                  child: Text.rich(
                    TextSpan(text: '${widget.poweredByLabel} ', children: [
                      TextSpan(
                        text: brand!.poweredBy,
                        style: const TextStyle(fontWeight: FontWeight.w600, color: FieldColors.primary600),
                      ),
                    ]),
                    textAlign: TextAlign.center,
                    style: FieldText.caption.copyWith(color: FieldColors.neutral500),
                  ),
                ),
              ),
            if (_wipe.value > 0)
              CustomPaint(painter: _WipePainter(radius: maxR * _wipe.value, origin: Offset(size.width + 40, size.height / 2))),
          ]),
        ),
      ),
    );
  }
}

/// Shows the band from [start] to [end] (fractions of the width).
class _Reveal extends CustomClipper<Rect> {
  const _Reveal(this.start, this.end);

  final double start;
  final double end;

  @override
  Rect getClip(Size size) => Rect.fromLTRB(size.width * start, 0, size.width * math.max(start, end), size.height);

  @override
  bool shouldReclip(_Reveal old) => old.start != start || old.end != end;
}

class _WipePainter extends CustomPainter {
  _WipePainter({required this.radius, required this.origin});

  final double radius;
  final Offset origin;

  @override
  void paint(Canvas canvas, Size size) =>
      canvas.drawCircle(origin, radius, Paint()..color = FieldColors.primary600);

  @override
  bool shouldRepaint(_WipePainter old) => old.radius != radius;
}
