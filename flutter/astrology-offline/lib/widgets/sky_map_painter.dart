// A 3D sky dome on a 2D canvas.
//
// The projection is gnomonic: the camera looks at (cameraAz, cameraAlt), and a
// point on the celestial sphere is projected onto the tangent plane. Drag and
// pinch are handled by `SkyMapView`.

import 'package:flutter/material.dart';

import '../engine/constellations.dart';
import '../engine/sky_frame.dart';
import 'sky_dso_layer.dart';
import 'sky_map_geometry.dart';

class SkyMapPainter extends CustomPainter {
  SkyMapPainter({
    required this.frame,
    required this.cameraAz,
    required this.cameraAlt,
    required this.zoom,
    required this.showGrid,
    required this.showLabels,
    required this.showBelowHorizon,
  });

  final SkyFrame frame;
  final double cameraAz, cameraAlt, zoom;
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
    final Rect rect = Offset.zero & size;
    canvas.drawRect(
      rect,
      Paint()
        ..shader = const LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: <Color>[Color(0xFF02040B), Color(0xFF0A1026), Color(0xFF060812)],
        ).createShader(rect),
    );

    final SkyCamera camera = SkyCamera(
      azimuth: cameraAz,
      altitude: cameraAlt,
      size: size,
      zoom: zoom,
    );
    if (showGrid) _drawGrid(canvas, camera);
    _drawHorizon(canvas, camera);
    _drawEcliptic(canvas, camera);
    _drawConstellations(canvas, camera);
    drawDeepSkyObjectsDome(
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
  }

  void _drawGrid(Canvas canvas, SkyCamera camera) {
    final Paint paint = Paint()
      ..color = Colors.white.withValues(alpha: 0.08)
      ..strokeWidth = 0.7
      ..style = PaintingStyle.stroke;
    for (final double alt in <double>[30, 60]) {
      final Path path = Path();
      bool started = false;
      for (int az = 0; az <= 360; az += 3) {
        final Offset? p = camera.project(alt, az.toDouble());
        if (p == null) {
          started = false;
          continue;
        }
        if (!started) {
          path.moveTo(p.dx, p.dy);
          started = true;
        } else {
          path.lineTo(p.dx, p.dy);
        }
      }
      canvas.drawPath(path, paint);
    }
    for (int az = 0; az < 360; az += 30) {
      final Path path = Path();
      bool started = false;
      for (int alt = 0; alt <= 90; alt += 3) {
        final Offset? p = camera.project(alt.toDouble(), az.toDouble());
        if (p == null) {
          started = false;
          continue;
        }
        if (!started) {
          path.moveTo(p.dx, p.dy);
          started = true;
        } else {
          path.lineTo(p.dx, p.dy);
        }
      }
      canvas.drawPath(path, paint);
    }
  }

  void _drawHorizon(Canvas canvas, SkyCamera camera) {
    final Paint paint = Paint()
      ..color = Colors.white.withValues(alpha: 0.35)
      ..strokeWidth = 1.1
      ..style = PaintingStyle.stroke;
    final Path path = Path();
    bool started = false;
    for (int az = 0; az <= 360; az += 2) {
      final Offset? p = camera.project(0, az.toDouble());
      if (p == null) {
        started = false;
        continue;
      }
      if (!started) {
        path.moveTo(p.dx, p.dy);
        started = true;
      } else {
        path.lineTo(p.dx, p.dy);
      }
    }
    canvas.drawPath(path, paint);

    for (final MapEntry<int, String> e in const <int, String>{
      0: 'N', 90: 'E', 180: 'S', 270: 'W',
    }.entries) {
      final Offset? p = camera.project(0, e.key.toDouble());
      if (p == null) continue;
      _label(canvas, e.value, p + const Offset(0, -12), Colors.white70, 12, bold: true);
    }
  }

  void _drawEcliptic(Canvas canvas, SkyCamera camera) {
    const Color gold = Color(0xFFFFD54F);
    final Path band = Path();
    bool started = false;
    for (final SkyPoint point in frame.eclipticNorth) {
      final Offset? p = camera.project(point.altitude, point.azimuth);
      if (p == null) {
        started = false;
        continue;
      }
      if (!started) {
        band.moveTo(p.dx, p.dy);
        started = true;
      } else {
        band.lineTo(p.dx, p.dy);
      }
    }
    for (int i = frame.eclipticSouth.length - 1; i >= 0; i--) {
      final SkyPoint point = frame.eclipticSouth[i];
      final Offset? p = camera.project(point.altitude, point.azimuth);
      if (p == null) continue;
      band.lineTo(p.dx, p.dy);
    }
    band.close();
    canvas.drawPath(
      band,
      Paint()
        ..color = gold.withValues(alpha: 0.05)
        ..style = PaintingStyle.fill,
    );

    final Paint paint = Paint()
      ..color = gold.withValues(alpha: 0.30)
      ..strokeWidth = 1.0
      ..style = PaintingStyle.stroke;
    final Path path = Path();
    started = false;
    for (final SkyPoint point in frame.ecliptic) {
      final Offset? p = camera.project(point.altitude, point.azimuth);
      if (p == null) {
        started = false;
        continue;
      }
      if (!started) {
        path.moveTo(p.dx, p.dy);
        started = true;
      } else {
        path.lineTo(p.dx, p.dy);
      }
    }
    canvas.drawPath(path, paint);

    if (!showLabels) return;
    for (final SkyMarker mark in frame.rashiMarks) {
      if (mark.altitude < 0 && !showBelowHorizon) continue;
      final Offset? p = camera.project(mark.altitude, mark.azimuth);
      if (p == null) continue;
      _label(canvas, mark.label, p, gold, 9);
    }
  }

  void _drawConstellations(Canvas canvas, SkyCamera camera) {
    final Map<String, SkyStar> byName = <String, SkyStar>{
      for (final SkyStar star in frame.stars) star.name: star,
    };
    final Paint line = Paint()
      ..color = Colors.lightBlue.withValues(alpha: 0.20)
      ..strokeWidth = 0.8;
    for (final Constellation constellation in constellations) {
      for (final List<String> pair in constellation.lines) {
        final SkyStar? a = byName[pair[0]];
        final SkyStar? b = byName[pair[1]];
        if (a == null || b == null) continue;
        if ((a.altitude < 0 || b.altitude < 0) && !showBelowHorizon) continue;
        final Offset? pa = camera.project(a.altitude, a.azimuth);
        final Offset? pb = camera.project(b.altitude, b.azimuth);
        if (pa == null || pb == null) continue;
        canvas.drawLine(pa, pb, line);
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
      final Offset? p = camera.project(alt / count, az / count);
      if (p != null) {
        _label(canvas, constellation.name, p,
            Colors.lightBlue.withValues(alpha: 0.55), 8);
      }
    }
  }

  void _drawStars(Canvas canvas, SkyCamera camera) {
    for (final SkyStar star in frame.stars) {
      if (star.altitude < 0 && !showBelowHorizon) continue;
      final Offset? p = camera.project(star.altitude, star.azimuth);
      if (p == null) continue;
      final double radius = (2.6 - star.magnitude * 0.28).clamp(0.5, 2.6);
      final double alpha = (1.0 - (star.magnitude + 1.5) / 6.0).clamp(0.35, 1.0);
      canvas.drawCircle(p, radius, Paint()..color = Colors.white.withValues(alpha: alpha));
      if (showLabels && star.magnitude < 1.6) {
        _label(canvas, star.name, p + Offset(radius + 3, -6), Colors.white54, 8);
      }
    }
  }

  void _drawBodies(Canvas canvas, SkyCamera camera) {
    for (final SkyBody body in frame.bodies) {
      if (body.altitude < 0 && !showBelowHorizon) continue;
      final Offset? p = camera.project(body.altitude, body.azimuth);
      if (p == null) continue;
      final Color color = _colors[body.id] ?? Colors.white;
      final double radius = _radius(body);
      final Paint glow = Paint()
        ..shader = RadialGradient(
          colors: <Color>[color.withValues(alpha: 0.28), color.withValues(alpha: 0.0)],
        ).createShader(Rect.fromCircle(center: p, radius: radius * 4));
      canvas.drawCircle(p, radius * 4, glow);
      canvas.drawCircle(p, radius, Paint()..color = color);
      canvas.drawCircle(
        p,
        radius,
        Paint()
          ..color = Colors.white.withValues(alpha: 0.55)
          ..style = PaintingStyle.stroke
          ..strokeWidth = 0.8,
      );
      if (showLabels) {
        _label(canvas, body.nameHindi, p + Offset(0, radius + 8), color, 10, bold: true);
      }
    }
  }

  void _drawLagna(Canvas canvas, SkyCamera camera) {
    final Offset? p = camera.project(frame.lagnaAltitude, frame.lagnaAzimuth);
    if (p == null) return;
    final Paint paint = Paint()
      ..color = const Color(0xFF80DEEA)
      ..strokeWidth = 1.4
      ..style = PaintingStyle.stroke;
    canvas.drawCircle(p, 10, paint);
    canvas.drawLine(p - const Offset(14, 0), p + const Offset(14, 0), paint);
    canvas.drawLine(p - const Offset(0, 14), p + const Offset(0, 14), paint);
    _label(canvas, 'à¤²à¤—à¥à¤¨', p + const Offset(0, 18), const Color(0xFF80DEEA), 11, bold: true);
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
      case 'uranus':
      case 'neptune':
        return 3;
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
  bool shouldRepaint(covariant SkyMapPainter old) =>
      old.frame.utc != frame.utc ||
      old.frame.latitude != frame.latitude ||
      old.frame.longitude != frame.longitude ||
      old.cameraAz != cameraAz ||
      old.cameraAlt != cameraAlt ||
      old.zoom != zoom ||
      old.showGrid != showGrid ||
      old.showLabels != showLabels ||
      old.showBelowHorizon != showBelowHorizon;
}


