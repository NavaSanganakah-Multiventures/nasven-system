// Upcoming solar and lunar eclipses with local horizon visibility.
// Global search/classification: `astro_ephemeris` (Astronomy Engine, MIT);
// visibility is our own horizon check. Pure Dart, offline.

import 'dart:math' as math;

import 'package:astro_ephemeris/astro_ephemeris.dart' as astro;
import 'package:astro_ephemeris/astronomy.dart' as ae;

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
    required this.visibleLocally,
    required this.obscurationPercent,
  });

  final EclipsePhenomenon phenomenon;

  /// Greatest eclipse (global peak), UTC.
  final DateTime peakUtc;

  /// The Sun/Moon is above the local horizon somewhere in the eclipse.
  final bool visibleLocally;

  /// Disc fraction inside the umbra at the peak, 0..100.
  final int obscurationPercent;

  String get label => phenomenon.label;
  bool get isSolar => phenomenon.isSolar;
}

class EclipseCalendarEngine {
  const EclipseCalendarEngine._();

  /// Eclipses peaking at or after [fromUtc], merged by time, for the next
  /// five years and capped at [limit].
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

  static EclipseEvent _solar(
      astro.SolarEclipse e, double lat, double lon) {
    final EclipsePhenomenon p = switch (e.kind) {
      astro.EclipseCategory.total => EclipsePhenomenon.solarTotal,
      astro.EclipseCategory.annular => EclipsePhenomenon.solarAnnular,
      astro.EclipseCategory.hybrid => EclipsePhenomenon.solarHybrid,
      astro.EclipseCategory.partial => EclipsePhenomenon.solarPartial,
      astro.EclipseCategory.penumbral => EclipsePhenomenon.solarPartial,
    };
    return EclipseEvent(
      phenomenon: p,
      peakUtc: e.peakUtc,
      visibleLocally: _visible(ae.Body.sun, e.peakUtc, 150, lat, lon),
      obscurationPercent: _percent(e.info.obscuration),
    );
  }

  static EclipseEvent _lunar(
      astro.LunarEclipse e, double lat, double lon) {
    final EclipsePhenomenon p = switch (e.kind) {
      astro.EclipseCategory.total => EclipsePhenomenon.lunarTotal,
      astro.EclipseCategory.partial => EclipsePhenomenon.lunarPartial,
      astro.EclipseCategory.penumbral => EclipsePhenomenon.lunarPenumbral,
      astro.EclipseCategory.annular => EclipsePhenomenon.lunarPenumbral,
      astro.EclipseCategory.hybrid => EclipsePhenomenon.lunarPenumbral,
    };
    final int window = e.info.sdPenum.ceil().clamp(10, 300);
    return EclipseEvent(
      phenomenon: p,
      peakUtc: e.peakUtc,
      visibleLocally: _visible(ae.Body.moon, e.peakUtc, window, lat, lon),
      obscurationPercent: _percent(e.info.obscuration),
    );
  }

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

  static int _percent(double? fraction) =>
      ((fraction ?? 0) * 100).round().clamp(0, 100).toInt();
  static const double _deg = math.pi / 180.0;
}

/// Isolate worker for [EclipseCalendarEngine.upcoming]. The search classifies
/// solar eclipses along their centre line, so it stays off the UI thread.
List<EclipseEvent> computeEclipseEvents(Map<String, Object> args) =>
    EclipseCalendarEngine.upcoming(
      fromUtc: DateTime.fromMillisecondsSinceEpoch(args['fromMs'] as int,
          isUtc: true),
      latitude: (args['lat'] as num).toDouble(),
      longitude: (args['lon'] as num).toDouble(),
      limit: args['limit'] as int? ?? 12,
    );
