// The whole celestial sphere as an orthographic globe.
//
// Unlike the dome painter (which shows a limited field of view), this shows the
// entire sphere at once: front-side objects are bright, back-side objects are
// dimmed. Drag/pinch rotates the globe.

import 'package:flutter/material.dart';

import '../engine/constellations.dart';
import '../engine/sky_frame.dart';
import 'sky_dso_layer.dart';
import 'sky_map_geometry.dart';

class SkyGlobePainter extends CustomPainter {
  SkyGlobePainter({
    required this.frame,
    required this.globeCenter,
    required this.globeRight,
    required this.globeUp,
    required this.zoom,
    required this.showGrid,
    required this.showLabels,
    required this.showBelowHorizon,
  });

  final SkyFrame frame;
  final SkyVector3 globeCenter, globeRight, globeUp;
  final double zoom;
  final bool showGrid, showLabels, showBelowHorizon;

  static const Map<String, Color> _colors = <String, Color>{
    'sun': Color(0xFFFFB300),
    'moon': Color(0xFFE8EAF6),
    'mars': Color(0xFFE53935),
    'mercury': Color(0xFF43A047),
    'jupiter': Color(0xFFFDD835),
    'venus': Color(0xFF80DEEA),
    'saturn': Color(0xFF90A4AE),
    'rahu': Color(0xFF7E57C2),
    'ketu': Color(0xFF8D6E63),
    'uranus': Color(0xFF4DD0E1),
    'neptune': Color(0xFF5C6BC0),
  };

  @override
  void paint(Canvas canvas, Size size) {
    final SkyGlobeCamera camera = SkyGlobeCamera(
      center: globeCenter,
      right: globeRight,
      up: globeUp,
      size: size,
      zoom: zoom,
    );
    final Offset center = Offset(size.width / 2, size.height / 2);
    final double radius = camera.radius;
    final Rect circle = Rect.fromCircle(center: center, radius: radius);

    canvas.drawCircle(
      center,
      radius,
      Paint()
        ..shader = const RadialGradient(
          center: Alignment(-0.35, -0.35),
          radius: 1.0,
          colors: <Color>[Color(0xFF172347), Color(0xFF070B17), Color(0xFF02040A)],
        ).createShader(circle),
    );

    canvas.save();
    canvas.clipPath(Path()..addOval(circle));
    if (showGrid) _drawGrid(canvas, camera);
    _drawHorizon(canvas, camera);
    _drawEcliptic(canvas, camera);
    _drawConstellations(canvas, camera);
    drawDeepSkyObjectsGlobe(
      canvas,
      camera,
      frame.deepSkyObjects,
      showLabels: showLabels,
      showBelowHorizon: showBelowHorizon,
      zoom: zoom,
    );
    _drawStars(canvas, camera);
    _drawBodies(canvas, camera);
    _drawLagna(canvas, camera);
    canvas.restore();

    canvas.drawCircle(
      center,
      radius,
      Paint()
        ..color = Colors.white.withValues(alpha: 0.22)
        ..style = PaintingStyle.stroke
        ..strokeWidth = 1.2,
    );
  }

  void _drawGrid(Canvas canvas, SkyGlobeCamera camera) {
    final Paint paint = Paint()
      ..color = Colors.white.withValues(alpha: 0.07)
      ..strokeWidth = 0.7
      ..style = PaintingStyle.stroke;
    for (final double alt in <double>[-60, -30, 0, 30, 60]) {
      final Path path = Path();
      bool started = false;
      for (int az = 0; az <= 360; az += 3) {
        final SkyProjected p = camera.project(alt, az.toDouble());
        if (!started) {
          path.moveTo(p.offset.dx, p.offset.dy);
          started = true;
        } else {
          path.lineTo(p.offset.dx, p.offset.dy);
        }
      }
      canvas.drawPath(path, paint);
    }
    for (int az = 0; az < 360; az += 30) {
      final Path path = Path();
      bool started = false;
      for (int alt = -90; alt <= 90; alt += 3) {
        final SkyProjected p = camera.project(alt.toDouble(), az.toDouble());
        if (!started) {
          path.moveTo(p.offset.dx, p.offset.dy);
          started = true;
        } else {
          path.lineTo(p.offset.dx, p.offset.dy);
        }
      }
      canvas.drawPath(path, paint);
    }
  }

  void _drawHorizon(Canvas canvas, SkyGlobeCamera camera) {
    final Paint paint = Paint()
      ..color = Colors.white.withValues(alpha: 0.45)
      ..strokeWidth = 1.1
      ..style = PaintingStyle.stroke;
    final Path path = Path();
    bool started = false;
    for (int az = 0; az <= 360; az += 2) {
      final SkyProjected p = camera.project(0, az.toDouble());
      if (!started) {
        path.moveTo(p.offset.dx, p.offset.dy);
        started = true;
      } else {
        path.lineTo(p.offset.dx, p.offset.dy);
      }
    }
    canvas.drawPath(path, paint);

    for (final MapEntry<int, String> e in const <int, String>{
      0: 'N', 90: 'E', 180: 'S', 270: 'W',
    }.entries) {
      final SkyProjected p = camera.project(0, e.key.toDouble());
      if (!p.front) continue;
      _label(canvas, e.value, p.offset + const Offset(0, -12),
          Colors.white70, 12, bold: true);
    }
  }

  void _drawEcliptic(Canvas canvas, SkyGlobeCamera camera) {
    const Color gold = Color(0xFFFFD54F);
    final Paint paint = Paint()
      ..color = gold.withValues(alpha: 0.28)
      ..strokeWidth = 1.0
      ..style = PaintingStyle.stroke;
    for (final List<SkyPoint> ring in <List<SkyPoint>>[
      frame.eclipticNorth,
      frame.ecliptic,
      frame.eclipticSouth,
    ]) {
      final Path path = Path();
      bool started = false;
      for (final SkyPoint point in ring) {
        final SkyProjected p = camera.project(point.altitude, point.azimuth);
        if (!started) {
          path.moveTo(p.offset.dx, p.offset.dy);
          started = true;
        } else {
          path.lineTo(p.offset.dx, p.offset.dy);
        }
      }
      canvas.drawPath(path, paint);
    }

    if (!showLabels) return;
    for (final SkyMarker mark in frame.rashiMarks) {
      if (mark.altitude < 0 && !showBelowHorizon) continue;
      final SkyProjected p = camera.project(mark.altitude, mark.azimuth);
      if (!p.front) continue;
      _label(canvas, mark.label, p.offset, gold, 8);
    }
  }

  void _drawConstellations(Canvas canvas, SkyGlobeCamera camera) {
    final Map<String, SkyStar> byName = <String, SkyStar>{
      for (final SkyStar star in frame.stars) star.name: star,
    };
    for (final Constellation constellation in constellations) {
      for (final List<String> pair in constellation.lines) {
        final SkyStar? a = byName[pair[0]];
        final SkyStar? b = byName[pair[1]];
        if (a == null || b == null) continue;
        if ((a.altitude < 0 || b.altitude < 0) && !showBelowHorizon) continue;
        final SkyProjected pa = camera.project(a.altitude, a.azimuth);
        final SkyProjected pb = camera.project(b.altitude, b.azimuth);
        final bool front = pa.front || pb.front;
        canvas.drawLine(
          pa.offset,
          pb.offset,
          Paint()
            ..color = Colors.lightBlue.withValues(alpha: front ? 0.22 : 0.06)
            ..strokeWidth = 0.8,
        );
      }
      if (!showLabels) continue;
      double az = 0, alt = 0;
      int count = 0;
      for (final String name in constellation.labelStars) {
        final SkyStar? star = byName[name];
        if (star == null) continue;
        if (star.altitude < 0 && !showBelowHorizon) continue;
        az += star.azimuth;
        alt += star.altitude;
        count++;
      }
      if (count == 0) continue;
      final SkyProjected p = camera.project(alt / count, az / count);
      if (!p.front) continue;
      _label(canvas, constellation.name, p.offset,
          Colors.lightBlue.withValues(alpha: 0.55), 8);
    }
  }

  void _drawStars(Canvas canvas, SkyGlobeCamera camera) {
    for (final SkyStar star in frame.stars) {
      if (star.altitude < 0 && !showBelowHorizon) continue;
      final SkyProjected p = camera.project(star.altitude, star.azimuth);
      final double radius = (2.6 - star.magnitude * 0.28).clamp(0.5, 2.6);
      final double base = (1.0 - (star.magnitude + 1.5) / 6.0).clamp(0.35, 1.0);
      final double alpha = base * (p.front ? 1.0 : 0.18);
      canvas.drawCircle(
        p.offset,
        radius,
        Paint()..color = Colors.white.withValues(alpha: alpha),
      );
      if (showLabels && p.front && star.magnitude < 1.6) {
        _label(canvas, star.name, p.offset + Offset(radius + 3, -6),
            Colors.white54, 8);
      }
    }
  }

  void _drawBodies(Canvas canvas, SkyGlobeCamera camera) {
    for (final SkyBody body in frame.bodies) {
      if (body.altitude < 0 && !showBelowHorizon) continue;
      final SkyProjected p = camera.project(body.altitude, body.azimuth);
      final Color color = _colors[body.id] ?? Colors.white;
      final double radius = _radius(body);
      final double alpha = p.front ? 1.0 : 0.20;
      final Paint glow = Paint()
        ..shader = RadialGradient(
          colors: <Color>[
            color.withValues(alpha: 0.28 * alpha),
            color.withValues(alpha: 0.0),
          ],
        ).createShader(Rect.fromCircle(center: p.offset, radius: radius * 4));
      canvas.drawCircle(p.offset, radius * 4, glow);
      canvas.drawCircle(p.offset, radius, Paint()..color = color.withValues(alpha: alpha));
      canvas.drawCircle(
        p.offset,
        radius,
        Paint()
          ..color = Colors.white.withValues(alpha: 0.55 * alpha)
          ..style = PaintingStyle.stroke
          ..strokeWidth = 0.8,
      );
      if (showLabels && p.front) {
        _label(canvas, body.nameHindi, p.offset + Offset(0, radius + 8), color, 9,
            bold: true);
      }
    }
  }

  void _drawLagna(Canvas canvas, SkyGlobeCamera camera) {
    final SkyProjected p = camera.project(frame.lagnaAltitude, frame.lagnaAzimuth);
    final Paint paint = Paint()
      ..color = const Color(0xFF80DEEA).withValues(alpha: p.front ? 1.0 : 0.25)
      ..strokeWidth = 1.4
      ..style = PaintingStyle.stroke;
    canvas.drawCircle(p.offset, 10, paint);
    canvas.drawLine(p.offset - const Offset(14, 0), p.offset + const Offset(14, 0), paint);
    canvas.drawLine(p.offset - const Offset(0, 14), p.offset + const Offset(0, 14), paint);
    if (showLabels && p.front) {
      _label(canvas, 'लग्न', p.offset + const Offset(0, 18),
          const Color(0xFF80DEEA), 10, bold: true);
    }
  }

  double _radius(SkyBody body) {
    switch (body.id) {
      case 'sun':
        return 10;
      case 'moon':
        return 9;
      case 'venus':
        return 6;
      case 'jupiter':
        return 5.5;
      case 'mars':
        return 4.5;
      case 'saturn':
        return 4;
      case 'mercury':
        return 3.5;
      default:
        return 3;
    }
  }

  void _label(
    Canvas canvas,
    String text,
    Offset position,
    Color color,
    double fontSize, {
    bool bold = false,
  }) {
    final TextPainter painter = TextPainter(
      text: TextSpan(
        text: text,
        style: TextStyle(
          color: color,
          fontSize: fontSize,
          fontWeight: bold ? FontWeight.w700 : FontWeight.w400,
          shadows: const <Shadow>[Shadow(color: Colors.black, blurRadius: 3)],
        ),
      ),
      textDirection: TextDirection.ltr,
    )..layout();
    painter.paint(canvas, position - Offset(painter.width / 2, painter.height / 2));
  }

  @override
  bool shouldRepaint(covariant SkyGlobePainter old) =>
      old.frame.utc != frame.utc ||
      old.frame.latitude != frame.latitude ||
      old.frame.longitude != frame.longitude ||
      old.globeCenter != globeCenter ||
      old.globeRight != globeRight ||
      old.globeUp != globeUp ||
      old.zoom != zoom ||
      old.showGrid != showGrid ||
      old.showLabels != showLabels ||
      old.showBelowHorizon != showBelowHorizon;
}
