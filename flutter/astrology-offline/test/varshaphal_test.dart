// Varshaphal finds the *most recent* solar return (the running annual
// chart). The old ±200-day bracket could contain two returns and converge on
// the wrong year.

import 'package:flutter_test/flutter_test.dart';
import 'package:nasven_astrology_offline/engine/ephemeris.dart';
import 'package:nasven_astrology_offline/engine/varshaphal.dart';

void main() {
  test('the return is the latest one before the reference date', () {
    final DateTime birth = DateTime.utc(1985, 3, 15, 6);
    final double natalSun =
        EphemerisEngine.calculatePlanets(birth)['sun']!.nirayanaLon;
    final DateTime around = DateTime.utc(2026, 6, 1);

    final VarshaphalResult r = VarshaphalEngine.calculate(
      birthUtc: birth,
      natalSunLon: natalSun,
      latitude: 23.1765,
      longitude: 75.7885,
      around: around,
    );

    expect(r.returnUtc.isAfter(around), isFalse,
        reason: 'the running year starts at the most recent return');
    expect(
      r.returnUtc.isAfter(around.subtract(const Duration(days: 370))),
      isTrue,
    );

    double d = EphemerisEngine.calculatePlanets(r.returnUtc)['sun']!.nirayanaLon -
        natalSun;
    if (d > 180) d -= 360;
    if (d < -180) d += 360;
    expect(d.abs(), lessThan(0.05), reason: 'solar longitude must match');
    expect(r.yearNumber, greaterThanOrEqualTo(41));
  });
}
