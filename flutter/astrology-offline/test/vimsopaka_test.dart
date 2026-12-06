// Vimsopaka Bala: sixteen vargas, weights summing to 20, and the dignity table.

import 'package:flutter_test/flutter_test.dart';
import 'package:nasven_astrology_offline/engine/chart_calculator.dart';
import 'package:nasven_astrology_offline/engine/vimsopaka.dart';

void main() {
  group('Vimsopaka weights', () {
    test('the sixteen varga weights sum to 20', () {
      final double sum = vimsopakaWeights.values.fold(0.0, (double a, double b) => a + b);
      expect(sum, closeTo(20.0, 1e-9));
      expect(vimsopakaWeights.containsKey(4), isTrue, reason: 'D4 must be present');
      expect(vimsopakaWeights, hasLength(16));
    });

    test('Jupiter is exalted in Cancer and debilitated in Capricorn', () {
      expect(VimsopakaEngine.dignityFactor('jupiter', 4), 1.0);
      expect(VimsopakaEngine.dignityFactor('jupiter', 10), 0.0);
      expect(VimsopakaEngine.dignityFactor('jupiter', 5), lessThan(1.0));
      expect(VimsopakaEngine.dignityFactor('jupiter', 11), greaterThan(0.0));
    });

    test('every graha score stays inside the 0..20 range', () {
      final ChartPayload chart = ChartCalculator.computeChart(
        type: ChartType.d1,
        utcTime: DateTime.utc(2026, 10, 16, 9, 47, 35),
        latitude: 23.85,
        longitude: 77.03,
      );
      final VimsopakaResult result = VimsopakaEngine.calculate(chart);
      expect(result.rows, isNotEmpty);
      for (final VimsopakaRow row in result.rows) {
        expect(row.score, inInclusiveRange(0.0, 20.0));
      }
    });
  });
}
