// The mean-elements engine: J2000 anchors and finite orbital points.

import 'package:astro_ephemeris/astronomy.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:nasven_astrology_offline/engine/mean_elements.dart';

void main() {
  final AstroTime j2000 = AstroTime.fromDateTime(DateTime.utc(2000, 1, 1, 12));

  test('Sun mean longitude at J2000 is about 280.46°', () {
    final MeanPosition p = MeanElements.forBody('sun', j2000);
    expect(p.longitude, closeTo(280.46, 0.5));
    expect(p.hasAphelion, isTrue);
    expect((p.aphelion - p.perihelion).abs(), closeTo(180.0, 0.01));
  });

  test('Moon mean longitude at J2000 is about 218.32°', () {
    final MeanPosition p = MeanElements.forBody('moon', j2000);
    expect(p.longitude, closeTo(218.32, 0.5));
  });

  test('Rahu mean node at J2000 is about 125.04°', () {
    final MeanPosition p = MeanElements.forBody('rahu', j2000);
    expect(p.longitude, closeTo(125.04, 0.5));
    expect(p.hasAphelion, isFalse);
  });

  test('every planet has finite mean elements', () {
    for (final String id in <String>[
      'mercury', 'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune',
    ]) {
      final MeanPosition p = MeanElements.forBody(id, j2000);
      expect(p.longitude.isFinite, isTrue, reason: id);
      expect(p.latitude.isFinite, isTrue, reason: id);
      expect(p.distanceAu, greaterThan(0), reason: id);
      expect(p.aphelion.isFinite, isTrue, reason: id);
      expect(p.perihelion.isFinite, isTrue, reason: id);
    }
  });
}
