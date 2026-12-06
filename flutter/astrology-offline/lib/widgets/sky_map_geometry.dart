// Gnomonic (dome) and orthographic (globe) cameras for the sky map.
//
// The globe uses a free trackball basis (center/right/up vectors) instead of a
// clamped yaw/pitch, so it can rotate a full 360° in any direction.

import 'dart:math' as math;

import 'package:flutter/material.dart';

SkyVector3 skyVector(double altitude, double azimuth) {
  final double a = altitude * math.pi / 180.0;
  final double z = azimuth * math.pi / 180.0;
  return SkyVector3(
    math.cos(a) * math.sin(z),
    math.cos(a) * math.cos(z),
    math.sin(a),
  );
}

SkyVector3 skyRight(double altitude, double azimuth) {
  final SkyVector3 c = skyVector(altitude, azimuth);
  SkyVector3 r = c.cross(const SkyVector3(0, 0, 1));
  if (r.length < 0.001) r = const SkyVector3(1, 0, 0);
  return r.normalized;
}

SkyVector3 skyUp(double altitude, double azimuth) {
  final SkyVector3 c = skyVector(altitude, azimuth);
  final SkyVector3 r = skyRight(altitude, azimuth);
  return r.cross(c).normalized;
}

class SkyVector3 {
  const SkyVector3(this.x, this.y, this.z);

  final double x, y, z;

  double get length => math.sqrt(x * x + y * y + z * z);

  SkyVector3 get normalized {
    final double l = length;
    return l == 0 ? const SkyVector3(0, 0, 0) : SkyVector3(x / l, y / l, z / l);
  }

  double dot(SkyVector3 o) => x * o.x + y * o.y + z * o.z;

  SkyVector3 cross(SkyVector3 o) => SkyVector3(
        y * o.z - z * o.y,
        z * o.x - x * o.z,
        x * o.y - y * o.x,
      );

  SkyVector3 operator -(SkyVector3 o) => SkyVector3(x - o.x, y - o.y, z - o.z);

  SkyVector3 operator *(double s) => SkyVector3(x * s, y * s, z * s);

  /// Rodrigues rotation around [axis] by [angle] radians.
  SkyVector3 rotate(SkyVector3 axis, double angle) {
    final SkyVector3 k = axis.normalized;
    final double c = math.cos(angle);
    final double s = math.sin(angle);
    final double d = dot(k);
    final SkyVector3 cross = k.cross(this);
    return SkyVector3(
      x * c + cross.x * s + k.x * d * (1 - c),
      y * c + cross.y * s + k.y * d * (1 - c),
      z * c + cross.z * s + k.z * d * (1 - c),
    );
  }

  @override
  bool operator ==(Object other) =>
      other is SkyVector3 && other.x == x && other.y == y && other.z == z;

  @override
  int get hashCode => Object.hash(x, y, z);
}

class SkyProjected {
  const SkyProjected(this.offset, this.depth);

  final Offset offset;
  final double depth;

  bool get front => depth >= 0;
}

class SkyGlobeCamera {
  SkyGlobeCamera({
    required this.center,
    required this.right,
    required this.up,
    required this.size,
    required this.zoom,
  });

  factory SkyGlobeCamera.fromAltAz({
    required double azimuth,
    required double altitude,
    required Size size,
    required double zoom,
  }) {
    final SkyVector3 c = skyVector(altitude, azimuth);
    final SkyVector3 r = skyRight(altitude, azimuth);
    return SkyGlobeCamera(
      center: c,
      right: r,
      up: r.cross(c).normalized,
      size: size,
      zoom: zoom,
    );
  }

  final SkyVector3 center, right, up;
  final Size size;
  final double zoom;

  double get radius => size.shortestSide * 0.46 * zoom;

  SkyProjected project(double altitude, double azimuth) {
    final SkyVector3 p = skyVector(altitude, azimuth);
    final double x = p.dot(right);
    final double y = p.dot(up);
    final double depth = p.dot(center);
    return SkyProjected(
      Offset(size.width / 2 + x * radius, size.height / 2 - y * radius),
      depth,
    );
  }
}

class SkyCamera {
  SkyCamera({
    required double azimuth,
    required double altitude,
    required this.size,
    required this.zoom,
  })  : center = skyVector(altitude, azimuth),
        right = skyRight(altitude, azimuth),
        up = skyUp(altitude, azimuth);

  final double zoom;
  final Size size;
  final SkyVector3 center, right, up;

  double get focal => size.shortestSide * 0.55 * zoom;

  Offset? project(double altitude, double azimuth) {
    final SkyVector3 p = skyVector(altitude, azimuth);
    final double dot = p.dot(center);
    if (dot <= 0.08) return null;
    final double x = p.dot(right) / dot;
    final double y = p.dot(up) / dot;
    return Offset(
      size.width / 2 + x * focal,
      size.height / 2 - y * focal,
    );
  }
}
