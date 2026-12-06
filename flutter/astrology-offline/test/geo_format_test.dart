// Coordinates and UTC offsets must keep their sign and their minutes.

import 'package:flutter_test/flutter_test.dart';
import 'package:nasven_astrology_offline/data/geo_format.dart';

void main() {
  test('latitude carries the hemisphere', () {
    expect(formatLatitude(23.1765), '23.1765° N');
    expect(formatLatitude(-33.8688), '33.8688° S');
  });

  test('longitude carries the hemisphere', () {
    expect(formatLongitude(75.7885), '75.7885° E');
    expect(formatLongitude(-74.0060), '74.0060° W');
  });

  test('UTC offset shows minutes, not a raw decimal', () {
    expect(formatUtcOffset(5.5), 'UTC +05:30');
    expect(formatUtcOffset(-5), 'UTC -05:00');
    expect(formatUtcOffset(5.75), 'UTC +05:45');
  });
}
