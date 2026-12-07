// Panchang fixes (Dec 2026): the 60-karana sequence, sunrise-day tithi, and
// the wall-clock conversion behind the "previous tithi" bug.
//
// The karana cycle now follows the printed-table scheme (Manorama-tika
// karana table, cross-checked with Drik Panchang for Dec 2026): SEVEN
// movable karanas (Bava..Vishti) cycling 8 times, with Shakuni a fixed
// karana opening the closing four from Krishna Chaturdashi's second half.
// (An 8-name cycle was tried in Dec 2026 and reverted: it shifts every
// later karana one step against both the book and Drik Panchang.)

import 'package:flutter_test/flutter_test.dart';
import 'package:nasven_astrology_offline/engine/panchang.dart';

const List<String> _movable = <String>[
  'बव', 'बालव', 'कौलव', 'तैतिल', 'गर', 'वणिज', 'विष्टि',
];

void main() {
  test('the 60 karanas follow the classical sequence', () {
    final List<String> expected = <String>[
      'किस्तुघ्न',
      for (int cycle = 0; cycle < 8; cycle++) ..._movable,
      'शकुनि',
      'चतुष्पाद',
      'नाग',
    ];
    expect(expected, hasLength(60));
    for (int i = 0; i < 60; i++) {
      expect(PanchangEngine.karanaNameAt(i), expected[i],
          reason: 'half-tithi ${i + 1}');
    }
  });

  test('elements are measured at sunrise, not 06:00', () {
    // 2026-12-06, Ujjain: Trayodashi begins in the small hours and is the
    // tithi at sunrise (06:55) — the classical day-start a printed
    // panchang shows (Drik Panchang: Trayodashi to 02:22 next day).
    final PanchangDetail p = PanchangEngine.calculateForSunrise(
      localDate: DateTime(2026, 12, 6),
      latitude: 23.1765,
      longitude: 75.7885,
      tzOffsetHours: 5.5,
    );
    expect(p.paksha, 'कृष्ण');
    expect(p.tithiName, 'त्रयोदशी');
    expect(p.sunriseTime, '06:55');
  });

  test('Dec 7 sunrise karana is Vishti (Chaturdashi first half)', () {
    final PanchangDetail p = PanchangEngine.calculateForSunrise(
      localDate: DateTime(2026, 12, 7),
      latitude: 23.1765,
      longitude: 75.7885,
      tzOffsetHours: 5.5,
    );
    expect(p.tithiName, 'चतुर्दशी');
    expect(p.karanaName, 'विष्टि');
  });

  test('utcFromWallClock converts fields, not the device-zone instant', () {
    // The bug: DateTime(y,m,d,6) is a LOCAL instant; subtracting the tz
    // offset double-counts on devices already in the target zone (IST
    // phones), shifting the measured instant 5.5h early — the previous
    // tithi. The helper must build from fields via DateTime.utc.
    expect(
      PanchangEngine.utcFromWallClock(DateTime(2026, 12, 7, 6), 5.5),
      DateTime.utc(2026, 12, 7, 0, 30),
    );
    expect(
      PanchangEngine.utcFromWallClock(DateTime(2026, 12, 7, 6), -4),
      DateTime.utc(2026, 12, 7, 10, 0),
    );
  });

  test('Dec 7 sunrise tithi is Chaturdashi (Trayodashi ended 02:22)', () {
    final PanchangDetail p = PanchangEngine.calculateForSunrise(
      localDate: DateTime(2026, 12, 7),
      latitude: 23.1765,
      longitude: 75.7885,
      tzOffsetHours: 5.5,
    );
    expect(p.paksha, 'कृष्ण');
    expect(p.tithiName, 'चतुर्दशी');
  });

  group('moonrise/moonset and end times (vs Drik Panchang, Dec 2026)', () {
    PanchangDetail forDay(int d, {double lat = 23.1765, double lon = 75.7885}) =>
        PanchangEngine.calculateForSunrise(
          localDate: DateTime(2026, 12, d),
          latitude: lat,
          longitude: lon,
          tzOffsetHours: 5.5,
        );

    test('Dec 6 Ujjain: moonset in the afternoon, no civil-day moonrise owed', () {
      final PanchangDetail p = forDay(6);
      expect(p.moonsetTime, startsWith('15:'));
      // Moonrose in the small hours belongs to the previous civil day's
      // early morning in this window; Dec 7 (below) carries the rise.
      expect(p.tithiEndsAt, isNotNull);
      expect(p.tithiEndsAt!.isAfter(DateTime.utc(2026, 12, 6, 20, 30)), isTrue);
      expect(p.tithiEndsAt!.isBefore(DateTime.utc(2026, 12, 6, 21, 15)), isTrue,
          reason: 'Trayodashi ends ~02:22 IST Dec 7 (Drik)');
      expect(p.nakshatraEndsAt, isNotNull);
      expect(p.nakshatraEndsAt!.isAfter(DateTime.utc(2026, 12, 6, 7, 45)), isTrue);
      expect(p.nakshatraEndsAt!.isBefore(DateTime.utc(2026, 12, 6, 8, 35)), isTrue,
          reason: 'Swati ends ~13:38 IST (Drik)');
    });

    test('Dec 7 Ujjain: moonrise in the early morning', () {
      final PanchangDetail p = forDay(7);
      expect(p.moonriseTime, startsWith('05:'));
      expect(p.moonsetTime, startsWith('16:'));
    });

    test('end labels carry the next-day prefix when needed', () {
      final PanchangDetail p = forDay(6);
      expect(p.tithiEndLabel, startsWith('कल '));
      expect(p.tithiEndLabel, contains('02:2'));
    });
  });

  test('sunrise/sunset strings stay valid HH:MM across the year', () {
    final RegExp hhmm = RegExp(r'^\d{2}:\d{2}$');
    for (final int month in <int>[1, 4, 7, 10]) {
      final PanchangDetail p = PanchangEngine.calculateForSunrise(
        localDate: DateTime(2026, month, 15),
        latitude: 23.1765,
        longitude: 75.7885,
        tzOffsetHours: 5.5,
      );
      expect(p.sunriseTime, matches(hhmm));
      expect(p.sunsetTime, matches(hhmm));
      expect(p.sunsetTime.compareTo(p.sunriseTime), greaterThan(0),
          reason: 'sunset after sunrise in month $month');
    }
  });
}
