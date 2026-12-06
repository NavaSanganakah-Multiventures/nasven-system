// A saved chart is a cache of the birth data; a correction must invalidate it.

import 'package:flutter_test/flutter_test.dart';
import 'package:nasven_astrology_offline/data/chart_invalidation.dart';

Map<String, Object?> row({
  String dob = '1995-01-01',
  String tob = '12:00:00',
  double tz = 5.5,
  double lat = 23.1765,
  double lon = 75.7885,
}) => <String, Object?>{
  'dob': dob,
  'tob': tob,
  'tz_offset': tz,
  'lat': lat,
  'lon': lon,
};

void main() {
  group('ChartInvalidation', () {
    test('identical birth data does not invalidate', () {
      expect(ChartInvalidation.birthFieldsChanged(row(), row()), isFalse);
    });

    test('a corrected date or time invalidates', () {
      expect(
        ChartInvalidation.birthFieldsChanged(row(), row(dob: '1995-01-02')),
        isTrue,
      );
      expect(
        ChartInvalidation.birthFieldsChanged(row(), row(tob: '12:00:01')),
        isTrue,
      );
    });

    test('a corrected timezone or coordinate invalidates', () {
      expect(
        ChartInvalidation.birthFieldsChanged(row(), row(tz: 4.5)),
        isTrue,
      );
      expect(
        ChartInvalidation.birthFieldsChanged(row(), row(lat: 23.0)),
        isTrue,
      );
      expect(
        ChartInvalidation.birthFieldsChanged(row(), row(lon: 76.0)),
        isTrue,
      );
    });

    test('a non-birth field does not invalidate', () {
      final Map<String, Object?> before = row();
      final Map<String, Object?> after = <String, Object?>{
        ...row(),
        'place_name': 'Mumbai',
      };
      expect(ChartInvalidation.birthFieldsChanged(before, after), isFalse);
    });

    test('int and double forms of the same number are equal', () {
      final Map<String, Object?> before = <String, Object?>{...row(), 'lat': 23};
      final Map<String, Object?> after = <String, Object?>{...row(), 'lat': 23.0};
      expect(ChartInvalidation.birthFieldsChanged(before, after), isFalse);
    });
  });
}
