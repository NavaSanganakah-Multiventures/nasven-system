// Ascendant (Lagna) calculation engine for NASVEN Jyotish Offline.
// Pure Dart. 100% offline, zero network latency, zero cloud leakage.

import 'dart:math' as math;

import 'package:astro_ephemeris/astronomy.dart';

import 'ayanamsa.dart';
import 'ephemeris.dart';

class LagnaEngine {
  const LagnaEngine._();

  /// Calculates Nirayana (Sidereal) Lagna for [utcTime], [latitude] and [longitude].
  static PlanetPosition calculateLagna({
    required DateTime utcTime,
    required double latitude,
    required double longitude,
  }) {
    final AstroTime time = AstroTime.fromDateTime(utcTime);
    final double t = time.tt / 36525.0;
    final double ayanamsa = calculateLahiriAyanamsa(time);

    // Greenwich Mean Sidereal Time in hours (0..24)
    final double gmst = siderealTime(time);

    // Local Sidereal Time (LST) in hours
    double lst = (gmst + longitude / 15.0) % 24.0;
    if (lst < 0) lst += 24.0;
    final double lstRad = (lst * 15.0 * math.pi) / 180.0;

    final double oblDeg = getObliquityDegrees(t);
    final double oblRad = (oblDeg * math.pi) / 180.0;
    final double latRad = (latitude * math.pi) / 180.0;

    // Tropical Ascendant (Sayana) formula:
    // tan(Asc) = cos(RAMC) / -(sin(RAMC)*cos(eps) + tan(lat)*sin(eps))
    final double numerator = math.cos(lstRad);
    final double denominator = -(math.sin(lstRad) * math.cos(oblRad) +
        math.tan(latRad) * math.sin(oblRad));

    final double lagnaSayana = normalizeAngle(
      (math.atan2(numerator, denominator) * 180.0) / math.pi,
    );

    final double lagnaNirayana = toNirayana(lagnaSayana, ayanamsa);

    return PlanetPosition.fromLongitude(
      id: 'lagna',
      nameHindi: 'लग्न',
      nirayanaLon: lagnaNirayana,
      shar: 0.0,
      sharDisha: 'सम',
      gati: 360.9856,
      gatiType: 'मार्गी',
      gatiLabel: 'सम',
      sharGati: 0.0,
      sharGatiDisha: 'स्थिर',
    );
  }
}
