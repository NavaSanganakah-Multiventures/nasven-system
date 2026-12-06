// The sky frame must produce finite alt/az for every body, star and the lagna.

import 'package:flutter_test/flutter_test.dart';
import 'package:nasven_astrology_offline/engine/sky_frame.dart';

void main() {
  test('every body, star and the lagna has a finite alt/az', () {
    final SkyFrame frame = buildSkyFrame(SkyFrameArgs(
      utcMs: DateTime.utc(2026, 10, 16, 9, 47, 35).millisecondsSinceEpoch,
      latitude: 23.85,
      longitude: 77.03,
    ));

    expect(frame.bodies, hasLength(11));
    for (final SkyBody body in frame.bodies) {
      expect(body.azimuth.isFinite, isTrue, reason: body.id);
      expect(body.altitude.isFinite, isTrue, reason: body.id);
      expect(body.azimuth, inInclusiveRange(0, 360), reason: body.id);
      expect(body.altitude, inInclusiveRange(-90, 90), reason: body.id);
    }

    expect(frame.stars, isNotEmpty);
    for (final SkyStar star in frame.stars) {
      expect(star.azimuth.isFinite, isTrue, reason: star.name);
      expect(star.altitude.isFinite, isTrue, reason: star.name);
    }

    expect(frame.ecliptic, isNotEmpty);
    expect(frame.eclipticNorth, isNotEmpty);
    expect(frame.eclipticSouth, isNotEmpty);
    expect(frame.rashiMarks, hasLength(12));
    expect(frame.lagnaAzimuth.isFinite, isTrue);
    expect(frame.lagnaAltitude.isFinite, isTrue);
    expect(frame.lstHours, inInclusiveRange(0, 24));
    expect(frame.ayanamsa, closeTo(24.2, 0.2));
  });
}
