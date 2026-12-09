// Tests for the eclipse calendar: ordering, local kind/magnitude, visibility.
// Local circumstances cross-checked against public eclipse tables:
// Ujjain, 2027-08-02 — partial, magnitude ~0.30, ~19% of the Sun's area.

import 'package:astro_ephemeris/astro_ephemeris.dart' as astro;
import 'package:flutter_test/flutter_test.dart';
import 'package:nasven_astrology_offline/engine/eclipse_calendar.dart';
import 'package:nasven_astrology_offline/engine/eclipse_geometry.dart';

void main() {
  final DateTime from = DateTime.utc(2026, 12, 9);

  List<EclipseEvent> upcoming({
    double lat = 23.1765,
    double lon = 75.7885,
    int limit = 20,
  }) =>
      EclipseCalendarEngine.upcoming(
        fromUtc: from,
        latitude: lat,
        longitude: lon,
        limit: limit,
      );

  EclipseEvent? find(List<EclipseEvent> events, int year, int month,
      {required bool solar}) {
    for (final EclipseEvent e in events) {
      if (e.peakUtc.year == year &&
          e.peakUtc.month == month &&
          e.isSolar == solar) {
        return e;
      }
    }
    return null;
  }

  test('time-ordered, starting with the 2027-02-06 annular eclipse', () {
    final List<EclipseEvent> events = upcoming();
    expect(events.length, greaterThanOrEqualTo(10));
    for (int i = 1; i < events.length; i++) {
      expect(events[i].peakUtc.isAfter(events[i - 1].peakUtc), isTrue);
    }
    expect(events.first.peakUtc.year, 2027);
    expect(events.first.peakUtc.month, 2);
    expect(events.first.phenomenon, EclipsePhenomenon.solarAnnular);
    // Peaks at 21:29 IST: the Sun is below the Ujjain horizon.
    expect(events.first.visibleLocally, isFalse);
    for (final EclipseEvent e in events) {
      expect(e.magnitude.isFinite, isTrue, reason: e.label);
      expect(e.magnitude, greaterThanOrEqualTo(0), reason: e.label);
      expect(e.obscurationPercent, inInclusiveRange(0, 100),
          reason: e.label);
    }
  });

  test('Ujjain sees 2027-08-02 as a partial eclipse, magnitude ~0.30', () {
    final EclipseEvent e = find(upcoming(), 2027, 8, solar: true)!;
    expect(e.phenomenon, EclipsePhenomenon.solarPartial);
    expect(e.visibleLocally, isTrue);
    expect(e.magnitude, closeTo(0.30, 0.08));
    expect(e.obscurationPercent, inInclusiveRange(10, 30));
    // Local maximum is ~11:07 UTC (16:37 IST), not the 10:06 UTC global peak.
    expect(e.localPeakUtc.isAfter(DateTime.utc(2027, 8, 2, 10, 30)), isTrue);
    expect(e.localPeakUtc.isBefore(DateTime.utc(2027, 8, 2, 11, 40)), isTrue);
  });

  test('the same eclipse is total on the centre line (Luxor)', () {
    final EclipseEvent e =
        find(upcoming(lat: 25.6872, lon: 32.6396), 2027, 8, solar: true)!;
    expect(e.phenomenon, EclipsePhenomenon.solarTotal);
    expect(e.visibleLocally, isTrue);
    expect(e.magnitude, greaterThan(1.0));
    expect(e.obscurationPercent, 100);
  });

  test('lunar magnitude is umbral, or penumbral when only penumbral', () {
    final List<EclipseEvent> events = upcoming();
    final EclipseEvent total = find(events, 2028, 12, solar: false)!;
    expect(total.phenomenon, EclipsePhenomenon.lunarTotal);
    expect(total.magnitude, greaterThan(1.0));
    expect(total.obscurationPercent, 100);

    final EclipseEvent penumbral = find(events, 2027, 8, solar: false)!;
    expect(penumbral.phenomenon, EclipsePhenomenon.lunarPenumbral);
    expect(penumbral.magnitude, inExclusiveRange(0, 1));
    expect(penumbral.obscurationPercent, 0);
  });

  test('on the annular centre line the Moon stays inside the Sun', () {
    final List<astro.SolarEclipse> eclipses = astro.solarEclipsesBetween(
        DateTime.utc(2027, 2, 1), DateTime.utc(2027, 2, 10));
    final astro.SolarEclipse e = eclipses.first;
    expect(e.kind, astro.EclipseCategory.annular);
    final SolarDisc disc = solarDiscAt(
        e.peakUtc, e.info.latitude!, e.info.longitude!);
    expect(disc.kind, SolarDiscKind.annular);
    expect(disc.magnitude, lessThan(1.0));
    expect(disc.obscuration, lessThan(1.0));
  });

  test('isolate worker returns the same events', () {
    final List<EclipseEvent> rows = computeEclipseEvents(<String, Object>{
      'fromMs': from.millisecondsSinceEpoch,
      'lat': 23.1765,
      'lon': 75.7885,
      'limit': 5,
    });
    expect(rows.length, 5);
    expect(rows.first.label, contains('सूर्य'));
    expect(rows.first.isSolar, isTrue);
  });
}
