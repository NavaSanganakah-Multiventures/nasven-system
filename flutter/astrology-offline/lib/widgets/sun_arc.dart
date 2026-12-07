// Sunrise arc for the "आज" panchang card (phase 3 motion).
//
// A quiet semicircle from sunrise (left horizon) to sunset (right), with
// the sun travelling along it as the day passes. The position eases in
// once when the card appears; reduced-motion users see the final position
// immediately. fractionOfDay is pure and unit-tested.

import 'dart:math' as math;

import 'package:flutter/material.dart';

class SunArc extends StatelessWidget {
  const SunArc({
    super.key,
    required this.sunrise,
    required this.sunset,
    required this.now,
  });

  final DateTime sunrise;
  final DateTime sunset;
  final DateTime now;

  /// 0 at sunrise, 1 at sunset, clamped outside the day.
  static double fractionOfDay(DateTime sunrise, DateTime sunset, DateTime now) {
    final int span = sunset.difference(sunrise).inMilliseconds;
    if (span <= 0) return 0;
    final double f = now.difference(sunrise).inMilliseconds / span;
    return f.clamp(0.0, 1.0).toDouble();
  }

  @override
  Widget build(BuildContext context) {
    final double target = fractionOfDay(sunrise, sunset, now);
    final bool dark = Theme.of(context).brightness == Brightness.dark;
    final Color arc = dark ? const Color(0xFFE3B341) : const Color(0xFF9A6B12);
    if (MediaQuery.of(context).disableAnimations) {
      return CustomPaint(painter: _SunArcPainter(target, arc), size: Size.infinite);
    }
    return TweenAnimationBuilder<double>(
      tween: Tween<double>(begin: 0, end: target),
      duration: const Duration(milliseconds: 900),
      curve: Curves.easeOutCubic,
      builder: (BuildContext context, double v, Widget? _) =>
          CustomPaint(painter: _SunArcPainter(v, arc), size: Size.infinite),
    );
  }
}

class _SunArcPainter extends CustomPainter {
  const _SunArcPainter(this.fraction, this.arcColor);

  final double fraction;
  final Color arcColor;

  @override
  void paint(Canvas canvas, Size size) {
    if (size.isEmpty) return;
    final double horizonY = size.height * 0.82;
    const double margin = 14;
    final double radius = math.min((size.width - margin * 2) / 2, size.height * 0.72);
    final Offset center = Offset(size.width / 2, horizonY);

    final Paint horizon = Paint()
      ..color = arcColor.withValues(alpha: 0.35)
      ..strokeWidth = 1;
    canvas.drawLine(
      Offset(margin - 6, horizonY),
      Offset(size.width - margin + 6, horizonY),
      horizon,
    );

    final Paint arc = Paint()
      ..color = arcColor.withValues(alpha: 0.55)
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.6
      ..strokeCap = StrokeCap.round;
    canvas.drawArc(
      Rect.fromCircle(center: center, radius: radius),
      math.pi,
      math.pi,
      false,
      arc,
    );

    // Sunrise / sunset end dots.
    final Paint endDot = Paint()..color = arcColor.withValues(alpha: 0.7);
    canvas.drawCircle(Offset(center.dx - radius, horizonY), 2.4, endDot);
    canvas.drawCircle(Offset(center.dx + radius, horizonY), 2.4, endDot);

    // The sun now: halo + core on the arc.
    final double angle = math.pi * (1 - fraction.clamp(0.0, 1.0));
    final Offset sun = center + Offset(math.cos(angle) * radius, -math.sin(angle) * radius);
    final Paint halo = Paint()..color = const Color(0xFFE3B341).withValues(alpha: 0.25);
    canvas.drawCircle(sun, 9, halo);
    final Paint core = Paint()..color = const Color(0xFFE3B341);
    canvas.drawCircle(sun, 4.2, core);
  }

  @override
  bool shouldRepaint(covariant _SunArcPainter oldDelegate) =>
      oldDelegate.fraction != fraction || oldDelegate.arcColor != arcColor;
}
