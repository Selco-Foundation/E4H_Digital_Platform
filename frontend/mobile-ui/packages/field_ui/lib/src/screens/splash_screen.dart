import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../foundation/colors.dart';
import '../foundation/theme.dart';
import '../foundation/typography.dart';

/// White splash: the logo grows in, "Powered by …" fades in, then a blue
/// circle wipes the screen and [onFinished] fires.
class FieldSplashScreen extends StatefulWidget {
  const FieldSplashScreen({
    super.key,
    required this.onFinished,
    this.poweredByLabel = 'Powered by',
    this.duration = const Duration(milliseconds: 3000),
  });

  final VoidCallback onFinished;

  /// Already translated; the brand's `poweredBy` name follows it in bold.
  final String poweredByLabel;
  final Duration duration;

  @override
  State<FieldSplashScreen> createState() => _FieldSplashScreenState();
}

class _FieldSplashScreenState extends State<FieldSplashScreen>
    with SingleTickerProviderStateMixin {
  late final AnimationController _c = AnimationController(
      vsync: this,
      duration: widget.duration,
    )
    ..forward().whenComplete(() {
      if (mounted) widget.onFinished();
    });

  // Phases as fractions of the whole run (design: 4.35s, kept in proportion).
  late final _logo = CurvedAnimation(
    parent: _c,
    curve: const Interval(0, 0.35, curve: Cubic(.2, .7, .2, 1)),
  );
  late final _byIn = CurvedAnimation(
    parent: _c,
    curve: const Interval(0.55, 0.68),
  );
  late final _byOut = CurvedAnimation(
    parent: _c,
    curve: const Interval(0.78, 0.85),
  );
  late final _wipe = CurvedAnimation(
    parent: _c,
    curve: const Interval(0.78, 0.98, curve: Cubic(.45, 0, .55, 1)),
  );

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
      value: SystemUiOverlayStyle.dark.copyWith(
        statusBarColor: const Color(0x00000000),
      ),
      child: Scaffold(
        backgroundColor: FieldColors.surface,
        body: AnimatedBuilder(
          animation: _c,
          builder:
              (context, _) => Stack(
                fit: StackFit.expand,
                children: [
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
                            child: ExcludeSemantics(
                              child:
                                  brand?.splashLogo ??
                                  brand?.logoStacked ??
                                  const SizedBox(),
                            ),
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
                          TextSpan(
                            text: '${widget.poweredByLabel} ',
                            children: [
                              TextSpan(
                                text: brand!.poweredBy,
                                style: const TextStyle(
                                  fontWeight: FontWeight.w600,
                                  color: FieldColors.primary600,
                                ),
                              ),
                            ],
                          ),
                          textAlign: TextAlign.center,
                          style: FieldText.caption.copyWith(
                            color: FieldColors.neutral500,
                          ),
                        ),
                      ),
                    ),
                  if (_wipe.value > 0)
                    CustomPaint(
                      painter: _WipePainter(
                        radius: maxR * _wipe.value,
                        origin: Offset(size.width + 40, size.height / 2),
                      ),
                    ),
                ],
              ),
        ),
      ),
    );
  }
}

class _WipePainter extends CustomPainter {
  _WipePainter({required this.radius, required this.origin});

  final double radius;
  final Offset origin;

  @override
  void paint(Canvas canvas, Size size) => canvas.drawCircle(
    origin,
    radius,
    Paint()..color = FieldColors.primary600,
  );

  @override
  bool shouldRepaint(_WipePainter old) => old.radius != radius;
}
