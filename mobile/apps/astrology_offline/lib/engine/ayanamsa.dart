// Ayanamsa and coordinate normalization engine for NASVEN Jyotish Offline.
// Pure Dart. 100% offline, matching NASVEN central backend definitions.

import 'package:astro_ephemeris/astronomy.dart';

import 'constants.dart';

/// Normalizes any angle in degrees to the range [0.0, 360.0).
double normalizeAngle(double angle) {
  double result = angle % 360.0;
  if (result < 0.0) result += 360.0;
  return result;
}

/// Converts Sayana (tropical) longitude to Nirayana (sidereal) longitude.
double toNirayana(double sayanaLon, double ayanamsa) {
  return normalizeAngle(sayanaLon - ayanamsa);
}

/// Calculates Lahiri (Chitrapaksha) Ayanamsa for an [AstroTime] instance.
///
/// Implements the Astrodienst SIDM_LAHIRI standard:
/// Base J2000 offset is 23.853056° plus IAU precession terms.
double calculateLahiriAyanamsa(AstroTime time) {
  final double t = time.tt / 36525.0; // Julian centuries from J2000.0 TT
  final double precession = t * (1.39656 - 0.00009 * t);
  return normalizeAngle(lahiriJ2000 + precession);
}

/// Convenience method to calculate Lahiri Ayanamsa directly from a UTC [DateTime].
double calculateLahiriAyanamsaFromUtc(DateTime utcTime) {
  final AstroTime time = AstroTime.fromDateTime(utcTime);
  return calculateLahiriAyanamsa(time);
}

/// Mean obliquity of the ecliptic in degrees for Julian centuries [t].
double getObliquityDegrees(double t) {
  return ObliquityCoeffs.a0 +
      ObliquityCoeffs.a1 * t +
      ObliquityCoeffs.a2 * t * t +
      ObliquityCoeffs.a3 * t * t * t;
}

/// Mean longitude of Rahu (ascending lunar node) in Sayana frame.
double getRahuSayana(double t) {
  final double lon = RahuMeanCoeffs.a0 +
      RahuMeanCoeffs.a1 * t +
      RahuMeanCoeffs.a2 * t * t +
      RahuMeanCoeffs.a3 * t * t * t;
  return normalizeAngle(lon);
}
