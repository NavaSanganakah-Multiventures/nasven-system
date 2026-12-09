import 'package:flutter/material.dart';

import '../engine/sky_frame_types.dart';
import 'sky_map_geometry.dart';

/// Draws Deep-Sky Objects (M45 कृत्तिका, M44 पुष्य, M42, M31, etc.) on the dome sky map.
void drawDeepSkyObjectsDome(
  Canvas canvas,
  SkyCamera camera,
  List<SkyDeepSkyObject> objects, {
  required bool showLabels,
  required bool showBelowHorizon,
  double zoom = 1.0,
}) {
  for (final SkyDeepSkyObject dso in objects) {
    if (!showBelowHorizon && dso.altitude < 0) continue;
    final Offset? p = camera.project(dso.altitude, dso.azimuth);
    if (p == null) continue;
    _drawDsoMarker(
      canvas,
      p,
      dso,
      dimmed: dso.altitude < 0,
      showLabel: showLabels && (zoom >= 1.15 || dso.magnitude <= 3.5),
    );
  }
}

/// Draws Deep-Sky Objects on the 3D orthographic sky globe.
void drawDeepSkyObjectsGlobe(
  Canvas canvas,
  SkyGlobeCamera camera,
  List<SkyDeepSkyObject> objects, {
  required bool showLabels,
  required bool showBelowHorizon,
  double zoom = 1.0,
}) {
  for (final SkyDeepSkyObject dso in objects) {
    if (!showBelowHorizon && dso.altitude < 0) continue;
    final SkyProjected proj = camera.project(dso.altitude, dso.azimuth);
    if (!proj.front) continue;
    _drawDsoMarker(
      canvas,
      proj.offset,
      dso,
      dimmed: dso.altitude < 0,
      showLabel: showLabels && (zoom >= 1.15 || dso.magnitude <= 3.5),
    );
  }
}

void _drawDsoMarker(
  Canvas canvas,
  Offset p,
  SkyDeepSkyObject dso, {
  required bool dimmed,
  required bool showLabel,
}) {
  final Color glowColor =
      const Color(0xFF4DD0E1).withValues(alpha: dimmed ? 0.10 : 0.22);
  canvas.drawCircle(p, 6.5, Paint()..color = glowColor);

  const double r = 4.2;
  final Path diamond = Path()
    ..moveTo(p.dx, p.dy - r)
    ..lineTo(p.dx + r, p.dy)
    ..lineTo(p.dx, p.dy + r)
    ..lineTo(p.dx - r, p.dy)
    ..close();
  final Color strokeColor =
      const Color(0xFF80DEEA).withValues(alpha: dimmed ? 0.32 : 0.85);
  canvas.drawPath(
    diamond,
    Paint()
      ..color = strokeColor
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.1,
  );

  if (!showLabel) return;
  final TextPainter tp = TextPainter(
    text: TextSpan(
      text: '${dso.id} ${dso.nameHindi}',
      style: TextStyle(
        color: const Color(0xFFB2EBF2).withValues(alpha: dimmed ? 0.35 : 0.82),
        fontSize: 9,
      ),
    ),
    textDirection: TextDirection.ltr,
  )..layout();
  tp.paint(canvas, p + const Offset(6, -5));
}
