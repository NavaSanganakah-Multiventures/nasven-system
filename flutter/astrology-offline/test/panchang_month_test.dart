// The month worker is pure, so it can be tested without an isolate.

import 'package:flutter_test/flutter_test.dart';
import 'package:nasven_astrology_offline/engine/panchang_month.dart';

void main() {
  test('a month has one complete panchang row per day', () {
    final List<Map<String, Object>> rows =
        computeMonthPanchang(<String, Object>{
      'year': 2026,
      'month': 2,
      'lat': 23.1765,
      'lon': 75.7885,
      'tz': 5.5,
    });

    expect(rows, hasLength(28), reason: 'February 2026 is not a leap month');
    for (int i = 0; i < rows.length; i++) {
      expect(rows[i]['day'], i + 1);
      expect(rows[i]['tithi'], isNotEmpty);
      expect(rows[i]['nakshatra'], isNotEmpty);
      expect(rows[i]['vaar'], isNotEmpty);
    }
  });
}
