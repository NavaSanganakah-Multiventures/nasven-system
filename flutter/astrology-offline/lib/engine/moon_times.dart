// Moonrise/moonset and tithi/nakshatra end times for the panchang engine.
//
// Altitude by bisection on the Moon's hour angle: geocentric RA/Dec from
// the ephemeris (same conversion the sky map uses), threshold at the
// upper-limb horizon (refraction + actual semidiameter). Forward-boundary
// searches step coarsely, then bisect to seconds. Extracted from
// panchang.dart to keep that file inside the line budget.

import 'dart:math' as math;

import 'package:astro_ephemeris/astronomy.dart';

import 'ayanamsa.dart';

/// One civil day's moonrise/moonset ("HH:MM" local, '' when absent).
class MoonTimes {
  const MoonTimes(this.rise, this.set);

  final String rise;
  final String set;
}

  // ---- Moonrise/moonset and tithi-nakshatra end times (Dec 2026) ----
  //
  // Altitude by bisection on the Moon's hour angle: geocentric RA/Dec from
  // the ephemeris (same conversion the sky map uses), threshold at the
  // upper-limb horizon (refraction + actual semidiameter). Forward
  // boundary searches step coarsely, then bisect to seconds.

  

  double moonSayanaLonAt(DateTime utc) => ecliptic(
        geoVector(Body.moon, AstroTime.fromDateTime(utc), true),
      ).elon;

  double moonElongationAt(DateTime utc) {
    final AstroTime time = AstroTime.fromDateTime(utc);
    final double moon = ecliptic(geoVector(Body.moon, time, true)).elon;
    final double sun = ecliptic(geoVector(Body.sun, time, true)).elon;
    return normalizeAngle(moon - sun);
  }

(double, double) _moonAltAndSemidiameter(
    DateTime utc,
    double latitude,
    double longitude,
  ) {
    final AstroTime time = AstroTime.fromDateTime(utc);
    final Vector eqj = geoVector(Body.moon, time, true);
    final Vector eqd = rotateVector(rotationEqjEqd(time), eqj);
    final Spherical sph = sphereFromVector(eqd);
    double lstDeg = ((siderealTime(time) + longitude / 15.0) % 24.0) * 15.0;
    if (lstDeg < 0) lstDeg += 360.0;
    final double ha = (lstDeg - sph.lon) * (math.pi / 180.0);
    final double lat = latitude * (math.pi / 180.0);
    final double dec = sph.lat * (math.pi / 180.0);
    final double alt = math.asin(
      (math.sin(dec) * math.sin(lat) +
              math.cos(dec) * math.cos(lat) * math.cos(ha))
          .clamp(-1.0, 1.0),
    );
    final double sd =
        math.asin(1737.4 / (sph.dist * 149597870.7)) * (180.0 / math.pi);
    // The altitude above is geocentric. The Moon's horizontal parallax
    // (~0.95°) lowers the topocentric altitude, so without this the rise/set
    // thresholds fire several minutes early (more at high latitude).
    final double distanceKm = sph.dist * 149597870.7;
    final double parallax =
        math.asin((6378.14 / distanceKm).clamp(-1.0, 1.0)) * (180.0 / math.pi);
    return ((alt * (180.0 / math.pi)) - parallax, sd);
  }

MoonTimes moonRiseSet({
    required DateTime utcTime,
    required double latitude,
    required double longitude,
    required double tzOffsetHours,
  }) {
    final DateTime localWall =
        utcTime.add(Duration(minutes: (tzOffsetHours * 60).round()));
    final DateTime dayStartUtc = DateTime.utc(
      localWall.year,
      localWall.month,
      localWall.day,
    ).subtract(Duration(minutes: (tzOffsetHours * 60).round()));
    const Duration step = Duration(minutes: 12);

    double f(DateTime u) {
      final (double alt, double sd) =
          _moonAltAndSemidiameter(u, latitude, longitude);
      return alt + 0.583 + sd; // > 0 once the upper limb is up
    }

    String fmt(DateTime utc) {
      final DateTime local = utc.add(
        Duration(minutes: (tzOffsetHours * 60).round(), seconds: 30),
      );
      return '${local.hour.toString().padLeft(2, '0')}:${local.minute.toString().padLeft(2, '0')}';
    }

    DateTime bisect(DateTime a, DateTime b) {
      double fa = f(a);
      for (int i = 0; i < 16; i++) {
        final DateTime m = a.add(b.difference(a) ~/ 2);
        final double fm = f(m);
        if ((fa < 0) == (fm < 0)) {
          a = m;
          fa = fm;
        } else {
          b = m;
        }
      }
      return a.add(b.difference(a) ~/ 2);
    }

    String? rise;
    String? set;
    DateTime prevT = dayStartUtc;
    double prevF = f(prevT);
    for (int i = 1; i <= 120 && (rise == null || set == null); i++) {
      final DateTime curT = dayStartUtc.add(step * i);
      final double curF = f(curT);
      if (prevF < 0 && curF >= 0 && rise == null) {
        rise = fmt(bisect(prevT, curT));
      } else if (prevF >= 0 && curF < 0 && set == null) {
        set = fmt(bisect(prevT, curT));
      }
      prevT = curT;
      prevF = curF;
    }
    return MoonTimes(rise ?? '', set ?? '');
  }

  /// First instant after [from] when [at] (a 0..360 longitude-like value)
  /// crosses [target], searched forward up to 30h then bisected.
DateTime? nextLongitudeBoundary({
    required DateTime from,
    required double Function(DateTime) at,
    required double target,
    required double wrap,
  }) {
    double g(DateTime u) {
      double d = (at(u) - target) % wrap;
      if (d < 0) d += wrap;
      if (d > wrap / 2) d -= wrap;
      return d;
    }

    const Duration step = Duration(minutes: 20);
    DateTime prevT = from;
    double prevG = g(prevT);
    for (int i = 1; i <= 90; i++) {
      final DateTime curT = from.add(step * i);
      final double curG = g(curT);
      if (prevG < 0 && curG >= 0) {
        DateTime a = prevT;
        DateTime b = curT;
        double ga = prevG;
        for (int k = 0; k < 16; k++) {
          final DateTime m = a.add(b.difference(a) ~/ 2);
          final double gm = g(m);
          if ((ga < 0) == (gm < 0)) {
            a = m;
            ga = gm;
          } else {
            b = m;
          }
        }
        return a.add(b.difference(a) ~/ 2);
      }
      prevT = curT;
      prevG = curG;
    }
    return null;
  }

String formatEndLabel(DateTime? endUtc, DateTime refUtc, double tz) {
    if (endUtc == null) return '';
    final Duration off = Duration(minutes: (tz * 60).round());
    final DateTime endLocal = endUtc.add(off);
    final DateTime refLocal = refUtc.add(off);
    final String hhmm =
        '${endLocal.hour.toString().padLeft(2, '0')}:${endLocal.minute.toString().padLeft(2, '0')}';
    final bool nextDay = endLocal.year != refLocal.year ||
        endLocal.month != refLocal.month ||
        endLocal.day != refLocal.day;
    return nextDay ? 'कल $hhmm' : hhmm;
  }

