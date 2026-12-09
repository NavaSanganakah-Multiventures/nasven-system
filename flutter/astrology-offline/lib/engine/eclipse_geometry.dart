// Disc geometry behind the eclipse calendar: how much of the Sun the Moon
// covers at a place, and how deep the Moon sits in Earth's shadow.
//
// Magnitude is the fraction of the eclipsed body's *diameter* covered;
// obscuration is the fraction of its *disc area* covered. Both are computed
// from `astro_ephemeris` vectors (Astronomy Engine, MIT) with the observer on
// a spherical Earth. Pure Dart, offline.

import 'dart:math' as math;

import 'package:astro_ephemeris/astronomy.dart' as ae;

const double _deg = math.pi / 180.0;
const double _kmPerAu = 149597870.7;
const double _sunRadiusKm = 695700.0;
const double _moonRadiusKm = 1737.4;
const double _earthRadiusKm = 6378.1366;

/// What the Moon covers at one place and instant.
enum SolarDiscKind { none, partial, annular, total }

/// The local solar disc at one instant.
class SolarDisc {
  const SolarDisc({
    required this.kind,
    required this.magnitude,
    required this.obscuration,
  });

  final SolarDiscKind kind;

  /// Fraction of the Sun's diameter covered (>= 1 at totality).
  final double magnitude;

  /// Fraction of the Sun's disc area covered, 0..1.
  final double obscuration;

  static const SolarDisc none = SolarDisc(
    kind: SolarDiscKind.none,
    magnitude: 0,
    obscuration: 0,
  );
}

/// The Moon's depth in Earth's shadow at one instant.
class LunarShadow {
  const LunarShadow({
    required this.umbralMagnitude,
    required this.penumbralMagnitude,
    required this.obscuration,
  });

  /// Fraction of the Moon's diameter inside the umbra (>= 1 at totality).
  final double umbralMagnitude;

  /// Fraction of the Moon's diameter inside the penumbra.
  final double penumbralMagnitude;

  /// Fraction of the Moon's disc area inside the umbra, 0..1.
  final double obscuration;
}

/// Local solar disc at [utc] for a place on a spherical Earth.
SolarDisc solarDiscAt(DateTime utc, double latitude, double longitude) {
  final ae.AstroTime time = ae.AstroTime.fromDateTime(utc);
  final ae.Vector observer = _observerEqj(time, latitude, longitude);
  final ae.Vector sun = _sub(ae.geoVector(ae.Body.sun, time, true), observer);
  final ae.Vector moon = _sub(ae.geoVector(ae.Body.moon, time, true), observer);
  final double separation = ae.angleBetween(moon, sun) * _deg;
  final double sunRadius = math.asin(_sunRadiusKm / _kmPerAu / sun.length());
  final double moonRadius = math.asin(_moonRadiusKm / _kmPerAu / moon.length());
  final double magnitude =
      (sunRadius + moonRadius - separation) / (2.0 * sunRadius);
  if (magnitude <= 0) return SolarDisc.none;
  final SolarDiscKind kind = separation + moonRadius <= sunRadius
      ? SolarDiscKind.annular
      : (separation + sunRadius <= moonRadius
          ? SolarDiscKind.total
          : SolarDiscKind.partial);
  return SolarDisc(
    kind: kind,
    magnitude: magnitude,
    obscuration: _obscuration(sunRadius, moonRadius, separation),
  );
}

/// Earth's umbra/penumbra at the Moon for [utc]; the same for every observer.
LunarShadow lunarShadowAt(DateTime utc) {
  final ae.AstroTime time = ae.AstroTime.fromDateTime(utc);
  final ae.Vector sun = ae.geoVector(ae.Body.sun, time, true);
  final ae.Vector moon = ae.geoVector(ae.Body.moon, time, true);
  final double sunKm = sun.length() * _kmPerAu;
  final double moonKm = moon.length() * _kmPerAu;
  // Distance of the Moon along the anti-solar shadow axis, and from it.
  final double axisKm = -_dot(moon, sun) / sun.length() * _kmPerAu;
  final double offsetKm =
      math.sqrt(math.max(0, moonKm * moonKm - axisKm * axisKm));
  final double umbraKm =
      _earthRadiusKm - axisKm * (_sunRadiusKm - _earthRadiusKm) / sunKm;
  final double penumbraKm =
      _earthRadiusKm + axisKm * (_sunRadiusKm + _earthRadiusKm) / sunKm;
  const double r = _moonRadiusKm;
  return LunarShadow(
    umbralMagnitude: (umbraKm + r - offsetKm) / (2.0 * r),
    penumbralMagnitude: (penumbraKm + r - offsetKm) / (2.0 * r),
    obscuration: umbraKm <= 0 ? 0 : _obscuration(r, umbraKm, offsetKm),
  );
}

/// The observer's geocentric position in the J2000 equatorial frame (AU).
ae.Vector _observerEqj(ae.AstroTime time, double latitude, double longitude) {
  final double lst = ae.siderealTime(time) + longitude / 15.0;
  final double theta = lst * 15.0 * _deg;
  final double phi = latitude * _deg;
  final ae.Vector eqd = ae.Vector(
    _earthRadiusKm * math.cos(phi) * math.cos(theta),
    _earthRadiusKm * math.cos(phi) * math.sin(theta),
    _earthRadiusKm * math.sin(phi),
    time,
  );
  final ae.Vector eqj = ae.rotateVector(ae.rotationEqdEqj(time), eqd);
  return ae.Vector(eqj.x / _kmPerAu, eqj.y / _kmPerAu, eqj.z / _kmPerAu, time);
}

ae.Vector _sub(ae.Vector a, ae.Vector b) =>
    ae.Vector(a.x - b.x, a.y - b.y, a.z - b.z, a.t);

double _dot(ae.Vector a, ae.Vector b) => a.x * b.x + a.y * b.y + a.z * b.z;

/// Overlapping area of two discs (radii [a], [b], centres [c] apart) as a
/// fraction of the first disc.
double _obscuration(double a, double b, double c) {
  if (c >= a + b) return 0;
  if (c <= (a - b).abs()) return a <= b ? 1 : (b * b) / (a * a);
  final double x = (a * a - b * b + c * c) / (2.0 * c);
  final double y = math.sqrt(math.max(0, a * a - x * x));
  final double lens1 = a * a * math.acos((x / a).clamp(-1.0, 1.0)) - x * y;
  final double lens2 =
      b * b * math.acos(((c - x) / b).clamp(-1.0, 1.0)) - (c - x) * y;
  return ((lens1 + lens2) / (math.pi * a * a)).clamp(0.0, 1.0);
}
