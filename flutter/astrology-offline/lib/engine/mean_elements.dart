// Mean orbital elements and the mean (madhyama) positions.
//
// The true positions come from `astro_ephemeris` (VSOP87 / Moon model). This
// file supplies the *mean* side of the Research table: J2000 mean elements,
// a Kepler solver, and the aphelion/perihelion of each orbit.
//
// Terms used in the UI:
//   à¤®à¤§à¥à¤¯à¤®   â€” mean geocentric longitude
//   à¤®à¤‚à¤¦à¥‹à¤šà¥à¤š â€” aphelion of the orbital ellipse (heliocentric)
//   à¤¶à¥€à¤˜à¥à¤°à¥‹à¤šà¥à¤š â€” perihelion of the orbital ellipse (heliocentric)

import 'dart:math' as math;

import 'package:astro_ephemeris/astronomy.dart' show AstroTime;

class MeanPosition {
  const MeanPosition({
    required this.longitude,
    required this.latitude,
    required this.distanceAu,
    required this.aphelion,
    required this.perihelion,
    required this.meanLongitude,
    required this.hasAphelion,
  });

  /// Mean geocentric ecliptic longitude, tropical degrees.
  final double longitude;

  /// Mean geocentric ecliptic latitude, tropical degrees.
  final double latitude;

  /// Mean geocentric distance in AU (0 for the nodes).
  final double distanceAu;

  /// Heliocentric aphelion longitude, tropical degrees.
  final double aphelion;

  /// Heliocentric perihelion longitude, tropical degrees.
  final double perihelion;

  /// Heliocentric mean longitude (L) for planets; geocentric for the Sun/Moon.
  final double meanLongitude;

  final bool hasAphelion;
}

class MeanElements {
  const MeanElements._();

  static const double _deg = math.pi / 180.0;
  static const double _rad = 180.0 / math.pi;
  static const double _auKm = 149597870.7;

  static MeanPosition forBody(String id, AstroTime time) {
    final double t = time.tt / 36525.0;
    switch (id) {
      case 'sun':
        return _sun(t);
      case 'moon':
        return _moon(t);
      case 'rahu':
        return _node(t, false);
      case 'ketu':
        return _node(t, true);
      default:
        return _planet(id, t);
    }
  }

  static MeanPosition _sun(double t) {
    final _Orbit earth = _orbit('earth', t);
    final double lon = _norm(earth.lon + 180.0);
    final double apogee = _norm(earth.peri + 180.0);
    return MeanPosition(
      longitude: lon,
      latitude: 0,
      distanceAu: earth.r,
      aphelion: apogee,
      perihelion: _norm(apogee + 180.0),
      meanLongitude: lon,
      hasAphelion: true,
    );
  }

  static MeanPosition _moon(double t) {
    final double lon = _norm(
      218.3164477 +
          481267.88123421 * t -
          0.0015786 * t * t +
          t * t * t / 538841.0 -
          t * t * t * t / 65194000.0,
    );
    final double perigee = _norm(
      83.3532465 +
          4069.0137287 * t -
          0.0103200 * t * t -
          t * t * t / 80053.0 +
          t * t * t * t / 18999000.0,
    );
    return MeanPosition(
      longitude: lon,
      latitude: 0,
      distanceAu: 385000.0 / _auKm,
      aphelion: _norm(perigee + 180.0),
      perihelion: perigee,
      meanLongitude: lon,
      hasAphelion: true,
    );
  }

  static MeanPosition _node(double t, bool ketu) {
    final double node = _norm(
      125.0445479 -
          1934.1362891 * t +
          0.0020754 * t * t +
          t * t * t / 467441.0 -
          t * t * t * t / 60616000.0,
    );
    final double lon = ketu ? _norm(node + 180.0) : node;
    return MeanPosition(
      longitude: lon,
      latitude: 0,
      distanceAu: 0,
      aphelion: double.nan,
      perihelion: double.nan,
      meanLongitude: lon,
      hasAphelion: false,
    );
  }

  static MeanPosition _planet(String id, double t) {
    final _Orbit earth = _orbit('earth', t);
    final _Orbit planet = _orbit(id, t);
    final double dx = planet.x - earth.x;
    final double dy = planet.y - earth.y;
    final double dz = planet.z - earth.z;
    final double r = math.sqrt(dx * dx + dy * dy + dz * dz);
    final double lon = _norm(math.atan2(dy, dx) * _rad);
    final double lat = math.asin((dz / r).clamp(-1.0, 1.0)) * _rad;
    return MeanPosition(
      longitude: lon,
      latitude: lat,
      distanceAu: r,
      aphelion: _norm(planet.peri + 180.0),
      perihelion: planet.peri,
      meanLongitude: planet.L,
      hasAphelion: true,
    );
  }

  static _Orbit _orbit(String id, double t) {
    final _Element e = _elements[id]!;
    final double a = e.a + e.aRate * t;
    final double ecc = e.e + e.eRate * t;
    final double inc = (e.i + e.iRate * t) * _deg;
    final double L = _norm(e.L + e.lRate * t);
    final double peri = _norm(e.peri + e.periRate * t);
    final double node = _norm(e.node + e.nodeRate * t);
    final double M = _norm(L - peri);
    final double E = _kepler(M * _deg, ecc);
    final double xp = a * (math.cos(E) - ecc);
    final double yp = a * math.sqrt(1.0 - ecc * ecc) * math.sin(E);
    final double w = (peri - node) * _deg;
    final double O = node * _deg;
    final double cw = math.cos(w), sw = math.sin(w);
    final double cO = math.cos(O), sO = math.sin(O);
    final double ci = math.cos(inc), si = math.sin(inc);
    final double x = (cw * cO - sw * sO * ci) * xp + (-sw * cO - cw * sO * ci) * yp;
    final double y = (cw * sO + sw * cO * ci) * xp + (-sw * sO + cw * cO * ci) * yp;
    final double z = (sw * si) * xp + (cw * si) * yp;
    final double r = math.sqrt(x * x + y * y + z * z);
    return _Orbit(
      x: x,
      y: y,
      z: z,
      r: r,
      lon: _norm(math.atan2(y, x) * _rad),
      lat: math.asin((z / r).clamp(-1.0, 1.0)) * _rad,
      peri: peri,
      L: L,
    );
  }

  static double _kepler(double m, double e) {
    double M = m % (2.0 * math.pi);
    if (M > math.pi) M -= 2.0 * math.pi;
    double E = M;
    for (int i = 0; i < 12; i++) {
      final double d = (E - e * math.sin(E) - M) / (1.0 - e * math.cos(E));
      E -= d;
      if (d.abs() < 1e-12) break;
    }
    return E;
  }

  static double _norm(double degrees) {
    double d = degrees % 360.0;
    if (d < 0) d += 360.0;
    return d;
  }

  // JPL approximate elements at J2000 and their per-century rates.
  static const Map<String, _Element> _elements = <String, _Element>{
    'mercury': _Element(0.38709927, 0.20563593, 7.00497902, 252.25032350, 77.45779628, 48.33076593, 0.00000037, 0.00001906, -0.00594749, 149472.67411175, 0.16047689, -0.12534081),
    'venus': _Element(0.72333566, 0.00677672, 3.39467605, 181.97909950, 131.60246718, 76.67984255, 0.00000390, -0.00004107, -0.00078890, 58517.81538729, 0.00268329, -0.27769418),
    'earth': _Element(1.00000261, 0.01671123, -0.00001531, 100.46457166, 102.93768193, 0.0, 0.00000562, -0.00004392, -0.01294668, 35999.37244981, 0.32327364, 0.0),
    'mars': _Element(1.52371034, 0.09339410, 1.84969142, -4.55343205, -23.94362959, 49.55953891, 0.00001847, 0.00007882, -0.00813131, 19140.30268499, 0.44441088, -0.29257343),
    'jupiter': _Element(5.20288700, 0.04838624, 1.30439695, 34.39644051, 14.72847983, 100.47390909, -0.00011607, -0.00013253, -0.00183714, 3034.74612775, 0.21252668, 0.20469106),
    'saturn': _Element(9.53667594, 0.05386179, 2.48599187, 49.95424423, 92.59887831, 113.66242448, -0.00125060, -0.00050991, 0.00193609, 1222.49362201, -0.41897216, -0.28867794),
    'uranus': _Element(19.18916464, 0.04725744, 0.77263783, 313.23810451, 170.95427630, 74.01692503, -0.00196176, -0.00004397, -0.00242939, 428.48202785, 0.40805281, 0.04240589),
    'neptune': _Element(30.06992276, 0.00859048, 1.77004347, -55.12002969, 44.96476227, 131.78422574, 0.00026291, 0.00005105, 0.00035372, 218.45945325, -0.32241464, -0.00508664),
  };
}

class _Element {
  const _Element(
    this.a,
    this.e,
    this.i,
    this.L,
    this.peri,
    this.node,
    this.aRate,
    this.eRate,
    this.iRate,
    this.lRate,
    this.periRate,
    this.nodeRate,
  );

  final double a, e, i, L, peri, node;
  final double aRate, eRate, iRate, lRate, periRate, nodeRate;
}

class _Orbit {
  const _Orbit({
    required this.x,
    required this.y,
    required this.z,
    required this.r,
    required this.lon,
    required this.lat,
    required this.peri,
    required this.L,
  });

  final double x, y, z, r, lon, lat, peri, L;
}
