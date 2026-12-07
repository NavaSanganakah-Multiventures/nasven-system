// "नक्षत्र-रात" sky motif — a quiet starfield for hero surfaces.
//
// Deterministic (fixed seed): the same sky on every frame, every launch,
// in both themes. Painted once per layout with plain circles and lines —
// no shader, no image asset, cheap on low-end phones. Gold stars are the
// minority accent; most stars are soft white, denser toward the top.

import 'dart:math' as math;

import 'package:flutter/material.dart';

class _Star {
  const _Star(this.x, this.y, this.radius, this.alpha, this.gold, this.sparkle);

  final double x; // 0..1 across
  final double y; // 0..1 down
  final double radius;
  final double alpha;
  final bool gold;
  final bool sparkle;
}

final List<_Star> _stars = _buildStars();

List<_Star> _buildStars() {
  final math.Random rng = math.Random(27); // 27 nakshatras — fixed sky.
  return List<_Star>.generate(110, (int i) {
    return _Star(
      rng.nextDouble(),
      math.pow(rng.nextDouble(), 1.35).toDouble(),
      0.7 + rng.nextDouble() * 1.3,
      0.15 + rng.nextDouble() * 0.55,
      i % 9 == 0,
      i % 13 == 0,
    );
  });
}

/// Fills its parent with the starfield. Parent must size it (Positioned.fill).
class NakshatraSkyOverlay extends StatelessWidget {
  const NakshatraSkyOverlay({super.key});

  @override
  Widget build(BuildContext context) {
    return CustomPaint(painter: _StarfieldPainter(), size: Size.infinite);
  }
}

class _StarfieldPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    if (size.isEmpty) return;
    final Paint dot = Paint()..style = PaintingStyle.fill;
    for (final _Star s in _stars) {
      final Offset c = Offset(s.x * size.width, s.y * size.height);
      dot.color = (s.gold ? const Color(0xFFE3B341) : Colors.white)
          .withValues(alpha: s.alpha);
      canvas.drawCircle(c, s.radius, dot);
      if (s.sparkle) {
        final double r = s.radius * 3.4;
        final Paint ray = Paint()
          ..color = dot.color.withValues(alpha: s.alpha * 0.55)
          ..strokeWidth = 1
          ..strokeCap = StrokeCap.round;
        canvas.drawLine(c - Offset(r, 0), c + Offset(r, 0), ray);
        canvas.drawLine(c - Offset(0, r), c + Offset(0, r), ray);
      }
    }

    // A faint zodiac ring rising from the bottom-right corner: the arc
    // every jyotishi reads the sky by, kept as watermark, not decoration
    // competing with the text.
    final Offset ringCenter = Offset(size.width * 1.02, size.height * 1.25);
    final double ringRadius = size.shortestSide * 0.95;
    final Paint ring = Paint()
      ..color = const Color(0xFFE3B341).withValues(alpha: 0.13)
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.2;
    canvas.drawCircle(ringCenter, ringRadius, ring);
    canvas.drawCircle(ringCenter, ringRadius * 0.82, ring);

    // 27 nakshatra ticks on the outer ring.
    final Paint tick = Paint()
      ..color = const Color(0xFFE3B341).withValues(alpha: 0.20)
      ..strokeWidth = 1.4
      ..strokeCap = StrokeCap.round;
    for (int i = 0; i < 27; i++) {
      final double a = (i / 27) * 2 * math.pi;
      final Offset outer = ringCenter +
          Offset(math.cos(a) * ringRadius, math.sin(a) * ringRadius);
      final Offset inner = ringCenter +
          Offset(math.cos(a) * ringRadius * 0.92, math.sin(a) * ringRadius * 0.92);
      canvas.drawLine(inner, outer, tick);
    }
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}
