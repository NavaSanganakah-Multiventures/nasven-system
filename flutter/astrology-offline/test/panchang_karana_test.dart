// Panchang fixes (Dec 2026): the 60-karana sequence, sunrise-day tithi, and
// the wall-clock conversion behind the "previous tithi" bug.
//
// The karana cycle was running 7 names instead of the classical 8, so every
// karana after the first cycle was misnamed. The sequence below is the
// classical one: Kimstughna, then Bava..Shakuni seven times, then
// Chatushpada, Naga, and Shakuni to close the lunar month.

import 'package:flutter_test/flutter_test.dart';
import 'package:nasven_astrology_offline/engine/panchang.dart';

const List<String> _movable = <String>[
  'बव', 'बालव', 'कौलव', 'तैतिल', 'गर', 'वणिज', 'विष्टि', 'शकुनि',
];

void main() {
  test('the 60 karanas follow the classical sequence', () {
    final List<String> expected = <String>[
      'किस्तुघ्न',
      for (int cycle = 0; cycle < 7; cycle++) ..._movable,
      'चतुष्पाद',
      'नाग',
      'शकुनि',
    ];
    expect(expected, hasLength(60));
    for (int i = 0; i < 60; i++) {
      expect(PanchangEngine.karanaNameAt(i), expected[i],
          reason: 'half-tithi ${i + 1}');
    }
  });

  test('elements are measured at sunrise, not 06:00', () {
    // 2026-12-06, Ujjain: at 06:00 the tithi is still Krishna Dwadashi,
    // but at actual sunrise (06:55) Krishna Trayodashi has begun — the
    // classical day-start, which is what a printed panchang shows.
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
