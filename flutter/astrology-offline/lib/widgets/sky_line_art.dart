// "नक्षत्र-रात" line art for empty states, plus the ॐ divider ornament.
//
// One small stroke-drawn sky — crescent, horizon arc, a few sparkle stars —
// reused wherever the app has nothing to show yet, so even empty screens
// carry the identity. Plain strokes in the accent gold; no image assets.

import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../theme/design_tokens.dart';
import '../theme/graha_colors.dart';

/// Stroke sky vignette: crescent moon over a horizon arc, sparkle stars.
class SkyLineArt extends StatelessWidget {
  const SkyLineArt({super.key, this.width = 176, this.height = 104});

  final double width;
  final double height;

  @override
  Widget build(BuildContext context) {
    final bool dark = Theme.of(context).brightness == Brightness.dark;
    return CustomPaint(
      size: Size(width, height),
      painter: _SkyLineArtPainter(GrahaColors.accent(dark: dark)),
    );
  }
}

class _SkyLineArtPainter extends CustomPainter {
  const _SkyLineArtPainter(this.gold);

  final Color gold;

  @override
  void paint(Canvas canvas, Size size) {
    if (size.isEmpty) return;
    final Paint stroke = Paint()
      ..color = gold
      ..style = PaintingStyle.stroke
      ..strokeCap = StrokeCap.round;
    final Offset center = Offset(size.width / 2, size.height * 0.96);

    // Horizon: a long low arc the crescent sits over.
    stroke
      ..color = gold.withValues(alpha: 0.45)
      ..strokeWidth = 1.4;
    canvas.drawArc(
      Rect.fromCircle(center: center, radius: size.width * 0.42),
      math.pi * 1.08,
      math.pi * 0.84,
      false,
      stroke,
    );

    // Crescent: outer circle minus offset circle (even-odd fill).
    final Path crescent = Path()
      ..fillType = PathFillType.evenOdd
      ..addOval(Rect.fromCircle(
        center: Offset(size.width * 0.38, size.height * 0.38),
        radius: size.height * 0.24,
      ))
      ..addOval(Rect.fromCircle(
        center: Offset(size.width * 0.44, size.height * 0.30),
        radius: size.height * 0.20,
      ));
    canvas.drawPath(
      crescent,
      Paint()..color = gold.withValues(alpha: 0.85),
    );

    // Sparkle stars: four-point crosses + dots, seeded positions.
    final List<Offset> sparkles = <Offset>[
      Offset(size.width * 0.62, size.height * 0.30),
      Offset(size.width * 0.76, size.height * 0.52),
      Offset(size.width * 0.24, size.height * 0.62),
    ];
    for (final Offset s in sparkles) {
      const double r = 5;
      stroke
        ..color = gold.withValues(alpha: 0.75)
        ..strokeWidth = 1.3;
      canvas.drawLine(s - const Offset(r, 0), s + const Offset(r, 0), stroke);
      canvas.drawLine(s - const Offset(0, r), s + const Offset(0, r), stroke);
    }
    final Paint dot = Paint()..color = gold.withValues(alpha: 0.80);
    for (final Offset d in <Offset>[
      Offset(size.width * 0.52, size.height * 0.18),
      Offset(size.width * 0.84, size.height * 0.28),
      Offset(size.width * 0.16, size.height * 0.34),
      Offset(size.width * 0.68, size.height * 0.68),
    ]) {
      canvas.drawCircle(d, 1.6, dot);
    }
  }

  @override
  bool shouldRepaint(covariant _SkyLineArtPainter oldDelegate) =>
      oldDelegate.gold != gold;
}

/// — ॐ — : a hairline, the symbol, a hairline. Used between an empty-state
/// message and whatever action follows it.
class OmDivider extends StatelessWidget {
  const OmDivider({super.key, this.width = 168});

  final double width;

  @override
  Widget build(BuildContext context) {
    final bool dark = Theme.of(context).brightness == Brightness.dark;
    final Color gold = GrahaColors.accent(dark: dark);
    Widget rule() => Container(
          width: 52,
          height: 1,
          color: gold.withValues(alpha: 0.45),
        );
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: <Widget>[
        rule(),
        const SizedBox(width: AppSpace.sm),
        Text(
          'ॐ',
          style: TextStyle(
            fontFamily: AppType.displayFamily,
            fontFamilyFallback: const <String>[AppType.bodyFamily],
            fontSize: 16,
            height: 1.2,
            color: gold,
          ),
        ),
        const SizedBox(width: AppSpace.sm),
        rule(),
      ],
    );
  }
}
