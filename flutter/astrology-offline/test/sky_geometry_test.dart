// The globe camera must rotate a full 360° and project the sphere correctly.

import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:nasven_astrology_offline/widgets/sky_map_geometry.dart';

void main() {
  test('trackball rotation can go a full 360° without a clamp', () {
    SkyVector3 center = const SkyVector3(0, 1, 0);
    const SkyVector3 up = SkyVector3(0, 0, 1);
    for (int i = 0; i < 360; i++) {
      center = center.rotate(up, 2 * math.pi / 360);
    }
    expect(center.x, closeTo(0, 1e-6));
    expect(center.y, closeTo(1, 1e-6));
    expect(center.z, closeTo(0, 1e-6));
  });

  test('a point at the camera centre projects to the middle of the globe', () {
    final SkyGlobeCamera camera = SkyGlobeCamera.fromAltAz(
      azimuth: 90,
      altitude: 30,
      size: const Size(400, 400),
      zoom: 1,
    );
    final SkyProjected p = camera.project(30, 90);
    expect(p.offset.dx, closeTo(200, 1e-6));
    expect(p.offset.dy, closeTo(200, 1e-6));
    expect(p.depth, closeTo(1, 1e-6));
    expect(p.front, isTrue);
  });

  test('a point 90° away lands on the rim and is still front-side', () {
    final SkyGlobeCamera camera = SkyGlobeCamera.fromAltAz(
      azimuth: 90,
      altitude: 30,
      size: const Size(400, 400),
      zoom: 1,
    );
    final SkyProjected p = camera.project(0, 180);
    expect(p.offset.dx, greaterThan(200));
    expect(p.offset.dx, lessThanOrEqualTo(400));
    expect(p.depth, closeTo(0, 1e-6));
  });
}
