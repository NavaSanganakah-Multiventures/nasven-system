// Upcoming solar and lunar eclipses with local visibility, magnitude and
// obscuration. Global search/classification: `astro_ephemeris` (Astronomy
// Engine, MIT); local disc geometry: `eclipse_geometry.dart`. Pure Dart,
// offline.

import 'dart:math' as math;

import 'package:astro_ephemeris/astro_ephemeris.dart' as astro;
import 'package:astro_ephemeris/astronomy.dart' as ae;

import 'eclipse_geometry.dart';

enum EclipsePhenomenon {
  solarTotal('पूर्ण सूर्य ग्रहण', true),
  solarAnnular('वलयाकार सूर्य ग्रहण', true),
  solarHybrid('संकर सूर्य ग्रहण', true),
  solarPartial('आंशिक सूर्य ग्रहण', true),
  lunarTotal('पूर्ण चन्द्र ग्रहण', false),
  lunarPartial('आंशिक चन्द्र ग्रहण', false),
  lunarPenumbral('उपछाया चन्द्र ग्रहण', false);

  const EclipsePhenomenon(this.label, this.isSolar);

  final String label;
  final bool isSolar;
}

/// One eclipse seen from one place; plain data, sendable to an isolate.
class EclipseEvent {
  const EclipseEvent({
    required this.phenomenon,
    required this.peakUtc,
    required this.localPeakUtc,
    required this.visibleLocally,
    required this.magnitude,
    required this.obscurationPercent,
  });

  /// What an observer sees: partial when the total/annular path misses them.
  final EclipsePhenomenon phenomenon;

  /// Greatest eclipse on the Earth (global search), UTC.
  final DateTime peakUtc;

  /// Greatest eclipse at the observer, UTC; equals [peakUtc] for the Moon.
  final DateTime localPeakUtc;

  /// The discs overlap while the Sun/Moon is above the local horizon.
  final bool visibleLocally;

  /// Fraction of the eclipsed body's diameter covered; >= 1 at totality.
  /// For a penumbral lunar eclipse this is the penumbral magnitude.
  final double magnitude;

  /// Fraction of the eclipsed body's disc area covered, 0..100.
  final int obscurationPercent;

  /// The label shown to the user. A solar eclipse that the Sun never rises
  /// for is labelled with the *global* kind, so mark it as such instead of
  /// implying the user would see it.
  String get label => isSolar && !visibleLocally
      ? '${phenomenon.label} (वैश्विक)'
      : phenomenon.label;
  bool get isSolar => phenomenon.isSolar;
}

class EclipseCalendarEngine {
  const EclipseCalendarEngine._();

  static const int _solarWindow = 180;
  static const int _solarStep = 3;
  static const double _deg = math.pi / 180.0;

  /// Eclipses peaking at or after [fromUtc], merged by global peak time, for
  /// the next five years and capped at [limit].
  static List<EclipseEvent> upcoming({
    required DateTime fromUtc,
    required double latitude,
    required double longitude,
    int limit = 12,
  }) {
    final DateTime toUtc =
        DateTime.utc(fromUtc.year + 5, fromUtc.month, fromUtc.day);
    final List<EclipseEvent> events = <EclipseEvent>[
      for (final astro.SolarEclipse e
          in astro.solarEclipsesBetween(fromUtc, toUtc))
        _solar(e, latitude, longitude),
      for (final astro.LunarEclipse e
          in astro.lunarEclipsesBetween(fromUtc, toUtc))
        _lunar(e, latitude, longitude),
    ]..sort((EclipseEvent a, EclipseEvent b) => a.peakUtc.compareTo(b.peakUtc));
    return events.take(limit).toList();
  }

  /// Sample the eclipse window for the strongest local disc, so the kind and
  /// magnitude describe what this place actually sees, not the global peak.
  static EclipseEvent _solar(
      astro.SolarEclipse e, double lat, double lon) {
    SolarDisc best = SolarDisc.none;
    DateTime bestUtc = e.peakUtc;
    for (int m = -_solarWindow; m <= _solarWindow; m += _solarStep) {
      final DateTime utc = e.peakUtc.add(Duration(minutes: m));
      if (_altitude(ae.Body.sun, utc, lat, lon) <= -0.5) continue;
      final SolarDisc disc = solarDiscAt(utc, lat, lon);
      if (disc.magnitude > best.magnitude) {
        best = disc;
        bestUtc = utc;
      }
    }
    // Refine around the best coarse sample (30 s steps) so the reported local
    // maximum is not limited by the 3-minute grid.
    if (best.magnitude > 0) {
      final DateTime center = bestUtc;
      for (int s = -_solarStep * 4; s <= _solarStep * 4; s++) {
        final DateTime utc = center.add(Duration(seconds: s * 30));
        if (_altitude(ae.Body.sun, utc, lat, lon) <= -0.5) continue;
        final SolarDisc disc = solarDiscAt(utc, lat, lon);
        if (disc.magnitude > best.magnitude) {
          best = disc;
          bestUtc = utc;
        }
      }
    }
    final bool seen = best.kind != SolarDiscKind.none;
    return EclipseEvent(
      phenomenon: seen ? _localSolar(best.kind) : _globalSolar(e.kind),
      peakUtc: e.peakUtc,
      localPeakUtc: seen ? bestUtc : e.peakUtc,
      visibleLocally: seen,
      magnitude: best.magnitude,
      obscurationPercent: seen ? _percent(best.obscuration) : 0,
    );
  }

  static EclipseEvent _lunar(
      astro.LunarEclipse e, double lat, double lon) {
    final EclipsePhenomenon p = _lunarKind(e.kind);
    // A lunar eclipse is simultaneous for everyone, so the global peak is
    // also the local maximum (only visibility differs by place).
    final LunarShadow shadow = lunarShadowAt(e.peakUtc);
    final bool penumbral = p == EclipsePhenomenon.lunarPenumbral;
    final int window = e.info.sdPenum.ceil().clamp(10, 300);
    return EclipseEvent(
      phenomenon: p,
      peakUtc: e.peakUtc,
      localPeakUtc: e.peakUtc,
      visibleLocally: _visible(ae.Body.moon, e.peakUtc, window, lat, lon),
      magnitude:
          penumbral ? shadow.penumbralMagnitude : shadow.umbralMagnitude,
      obscurationPercent: penumbral ? 0 : _percent(shadow.obscuration),
    );
  }

  static EclipsePhenomenon _localSolar(SolarDiscKind kind) => switch (kind) {
        SolarDiscKind.total => EclipsePhenomenon.solarTotal,
        SolarDiscKind.annular => EclipsePhenomenon.solarAnnular,
        SolarDiscKind.partial => EclipsePhenomenon.solarPartial,
        SolarDiscKind.none => EclipsePhenomenon.solarPartial,
      };

  static EclipsePhenomenon _globalSolar(astro.EclipseCategory kind) =>
      switch (kind) {
        astro.EclipseCategory.total => EclipsePhenomenon.solarTotal,
        astro.EclipseCategory.annular => EclipsePhenomenon.solarAnnular,
        astro.EclipseCategory.hybrid => EclipsePhenomenon.solarHybrid,
        astro.EclipseCategory.partial => EclipsePhenomenon.solarPartial,
        astro.EclipseCategory.penumbral => EclipsePhenomenon.solarPartial,
      };

  static EclipsePhenomenon _lunarKind(astro.EclipseCategory kind) =>
      switch (kind) {
        astro.EclipseCategory.total => EclipsePhenomenon.lunarTotal,
        astro.EclipseCategory.partial => EclipsePhenomenon.lunarPartial,
        astro.EclipseCategory.penumbral => EclipsePhenomenon.lunarPenumbral,
        astro.EclipseCategory.annular => EclipsePhenomenon.lunarPenumbral,
        astro.EclipseCategory.hybrid => EclipsePhenomenon.lunarPenumbral,
      };

  /// True when the body clears -0.5° at the peak or within ±[window] minutes.
  static bool _visible(ae.Body body, DateTime peak, int window,
      double lat, double lon) {
    if (_altitude(body, peak, lat, lon) > -0.5) return true;
    final int step = math.max(5, window ~/ 12);
    for (int m = -window; m <= window; m += step) {
      if (m != 0 &&
          _altitude(body, peak.add(Duration(minutes: m)), lat, lon) > -0.5) {
        return true;
      }
    }
    return false;
  }

  /// Geometric altitude, degrees (no refraction).
  static double _altitude(
      ae.Body body, DateTime utc, double lat, double lon) {
    final ae.AstroTime time = ae.AstroTime.fromDateTime(utc);
    final ae.Vector eqd = ae.rotateVector(
        ae.rotationEqjEqd(time), ae.geoVector(body, time, true));
    final ae.Spherical sph = ae.sphereFromVector(eqd);
    final double lstDeg = (ae.siderealTime(time) + lon / 15.0) * 15.0;
    final double dec = sph.lat * _deg;
    final double phi = lat.clamp(-89.5, 89.5) * _deg;
    final double ha = (lstDeg - sph.lon) * _deg;
    final double sinAlt = math.sin(dec) * math.sin(phi) +
        math.cos(dec) * math.cos(phi) * math.cos(ha);
    return math.asin(sinAlt.clamp(-1.0, 1.0)) / _deg;
  }

  static int _percent(double fraction) =>
      (fraction * 100).round().clamp(0, 100).toInt();
}

/// Isolate worker for [EclipseCalendarEngine.upcoming]. The search classifies
/// solar eclipses along their centre line and samples local discs, so it stays
/// off the UI thread. Throws [ArgumentError] when a required argument is
/// missing or mistyped instead of failing with a bare cast error.
List<EclipseEvent> computeEclipseEvents(Map<String, Object> args) {
  final Object? fromMs = args['fromMs'];
  final Object? lat = args['lat'];
  final Object? lon = args['lon'];
  if (fromMs is! int || lat is! num || lon is! num) {
    throw ArgumentError(
        'computeEclipseEvents needs fromMs (int), lat (num) and lon (num).');
  }
  final Object? limit = args['limit'];
  return EclipseCalendarEngine.upcoming(
    fromUtc: DateTime.fromMillisecondsSinceEpoch(fromMs, isUtc: true),
    latitude: lat.toDouble(),
    longitude: lon.toDouble(),
    limit: limit is int && limit > 0 ? limit : 12,
  );
}
