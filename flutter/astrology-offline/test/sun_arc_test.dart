// SunArc fractionOfDay — the pure math behind the "आज" sunrise arc.

import 'package:flutter_test/flutter_test.dart';
import 'package:nasven_astrology_offline/widgets/sun_arc.dart';

void main() {
  final DateTime sunrise = DateTime(2026, 12, 7, 7, 0);
  final DateTime sunset = DateTime(2026, 12, 7, 17, 12); // 612 minutes

  test('at sunrise the sun is at the left horizon (0)', () {
    expect(SunArc.fractionOfDay(sunrise, sunset, sunrise), 0);
  });

  test('at solar noon the sun is halfway (0.5)', () {
    final DateTime noon = sunrise.add(const Duration(minutes: 306));
    expect(SunArc.fractionOfDay(sunrise, sunset, noon), closeTo(0.5, 0.001));
  });

  test('at sunset the sun reaches the right horizon (1)', () {
    expect(SunArc.fractionOfDay(sunrise, sunset, sunset), 1);
  });

  test('before sunrise and after sunset clamp instead of overshooting', () {
    expect(
      SunArc.fractionOfDay(sunrise, sunset, sunrise.subtract(const Duration(hours: 2))),
      0,
    );
    expect(
      SunArc.fractionOfDay(sunrise, sunset, sunset.add(const Duration(hours: 2))),
      1,
    );
  });

  test('an inverted day (sunset before sunrise) stays at 0, never NaN/negative', () {
    expect(SunArc.fractionOfDay(sunset, sunrise, sunrise), 0);
  });
}
