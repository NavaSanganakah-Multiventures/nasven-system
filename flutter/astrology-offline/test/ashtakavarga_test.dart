// Sarvashtakavarga must total 337 bindus — the classical invariant.

import 'package:flutter_test/flutter_test.dart';
import 'package:nasven_astrology_offline/engine/ashtakavarga.dart';
import 'package:nasven_astrology_offline/engine/chart_calculator.dart';

void main() {
  test('Sarvashtakavarga totals exactly 337 bindus', () {
    final ChartPayload chart = ChartCalculator.computeChart(
      type: ChartType.d1,
      utcTime: DateTime.utc(2026, 10, 16, 9, 47, 35),
      latitude: 23.85,
      longitude: 77.03,
    );
    final AshtakavargaResult result = AshtakavargaEngine.calculate(chart);

    expect(result.total, 337);
    expect(result.sav, hasLength(12));
    for (final String graha in ashtakavargaGrahas) {
      expect(result.bav[graha], hasLength(12), reason: '$graha BAV');
    }
  });
}
