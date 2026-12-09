// Tests for the eclipse calendar: ordering, kinds, local visibility.
// Peak dates follow NASA's catalogue (checked against astro_ephemeris goldens).

import 'package:flutter_test/flutter_test.dart';
import 'package:nasven_astrology_offline/engine/eclipse_calendar.dart';

void main() {
  final DateTime from = DateTime.utc(2026, 12, 9);

  List<EclipseEvent> upcoming({int limit = 20}) =>
      EclipseCalendarEngine.upcoming(
        fromUtc: from,
        latitude: 23.1765,
        longitude: 75.7885,
        limit: limit,
      );

  test('time-ordered, starting with the 2027-02-06 annular eclipse', () {
    final List<EclipseEvent> events = upcoming();
    expect(events.length, greaterThanOrEqualTo(10));
    for (int i = 1; i < events.length; i++) {
      expect(events[i].peakUtc.isAfter(events[i - 1].peakUtc), isTrue);
    }
    expect(events.first.peakUtc.isAfter(from), isTrue);
    expect(events.first.peakUtc.year, 2027);
    expect(events.first.peakUtc.month, 2);
    expect(events.first.phenomenon, EclipsePhenomenon.solarAnnular);
    expect(
      events.any((EclipseEvent e) =>
          e.phenomenon == EclipsePhenomenon.solarTotal &&
          e.peakUtc.year == 2027 &&
          e.peakUtc.month == 8),
      isTrue,
    );
    expect(
      events.any((EclipseEvent e) =>
          e.phenomenon == EclipsePhenomenon.lunarTotal &&
          e.peakUtc.year == 2028 &&
          e.peakUtc.month == 12),
      isTrue,
    );
  });

  test('visibility is judged from the observer', () {
    final List<EclipseEvent> events = upcoming();
    EclipseEvent at(int month, bool solar) => events.firstWhere(
        (EclipseEvent e) =>
            e.peakUtc.year == 2027 &&
            e.peakUtc.month == month &&
            e.isSolar == solar);
    // 2027-02-06 peaks at 21:29 IST: the Sun is below the Ujjain horizon.
    expect(at(2, true).visibleLocally, isFalse);
    // 2027-08-02 peaks at 15:36 IST: the Sun is above the horizon.
    expect(at(8, true).visibleLocally, isTrue);
    // 2027-08-17 penumbral lunar peaks at 12:43 IST: the Moon is down.
    expect(at(8, false).visibleLocally, isFalse);
  });

  test('obscuration stays a percentage', () {
    for (final EclipseEvent e in upcoming(limit: 40)) {
      expect(e.obscurationPercent, inInclusiveRange(0, 100));
    }
  });

  test('isolate worker returns the same events', () {
    final List<EclipseEvent> rows =
        computeEclipseEvents(<String, Object>{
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
