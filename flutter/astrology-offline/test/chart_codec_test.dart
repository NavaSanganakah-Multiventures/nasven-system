// A stored chart payload must survive the round trip byte-for-number.

import 'package:flutter_test/flutter_test.dart';
import 'package:nasven_astrology_offline/data/chart_codec.dart';
import 'package:nasven_astrology_offline/engine/chart_calculator.dart';

void main() {
  ChartPayload sample(ChartType type) => ChartCalculator.computeChart(
    type: type,
    utcTime: DateTime.utc(1990, 1, 15, 4, 30),
    latitude: 26.85,
    longitude: 80.95,
  );

  group('ChartCodec', () {
    test('a computed D1 chart survives encode/decode', () {
      final chart = sample(ChartType.d1);
      final restored = ChartCodec.decode(ChartCodec.encode(chart));

      expect(restored.chartType, chart.chartType);
      expect(restored.engineVersion, chart.engineVersion);
      expect(restored.computedAt, chart.computedAt);
      expect(restored.lagnaRashi, chart.lagnaRashi);
      expect(restored.planets.keys.toSet(), chart.planets.keys.toSet());
      expect(restored.houses.keys.toSet(), chart.houses.keys.toSet());
    });

    test('planet longitudes keep four decimals through the round trip', () {
      final chart = sample(ChartType.moon);
      final restored = ChartCodec.decode(ChartCodec.encode(chart));

      for (final id in chart.planets.keys) {
        expect(
          restored.planets[id]!.nirayanaLon,
          closeTo(chart.planets[id]!.nirayanaLon, 0.0001),
          reason: 'longitude of $id changed in storage',
        );
        expect(restored.planets[id]!.nakshatra, chart.planets[id]!.nakshatra);
        expect(restored.planets[id]!.gatiType, chart.planets[id]!.gatiType);
      }
    });

    test('house occupants are preserved', () {
      final chart = sample(ChartType.d9);
      final restored = ChartCodec.decode(ChartCodec.encode(chart));

      for (final entry in chart.houses.entries) {
        expect(restored.houses[entry.key]!.rashi, entry.value.rashi);
        expect(restored.houses[entry.key]!.planets, entry.value.planets);
      }
    });

    test('unreadable text is rejected instead of half-parsed', () {
      expect(() => ChartCodec.decode('not json at all'), throwsA(isA<FormatException>()));
      expect(() => ChartCodec.decode('[1,2,3]'), throwsA(isA<FormatException>()));
    });
  });
}
