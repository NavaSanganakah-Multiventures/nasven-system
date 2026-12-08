// Vimshottari is a 120-year cycle that repeats. A nativity older than the
// first cycle must still get a current mahadasha/antardasha chain.

import 'package:flutter_test/flutter_test.dart';
import 'package:nasven_astrology_offline/engine/dasha.dart';

void main() {
  test('a 130-year target lands in the second cycle, not an empty chain', () {
    final DashaTreeResult r = DashaEngine.calculateVimshottari(
      birthDateUtc: DateTime.utc(1900, 1, 1),
      moonNirayanaLon: 123.4,
      targetDateUtc: DateTime.utc(2030, 6, 1),
    );

    expect(r.mahadashas.length, greaterThan(9));
    expect(r.currentMahadasha, isNotNull);
    expect(r.currentAntardasha, isNotNull);
    expect(r.currentPratyantar, isNotNull);
  });

  test('a birth inside the first cycle keeps the usual nine mahadashas', () {
    final DashaTreeResult r = DashaEngine.calculateVimshottari(
      birthDateUtc: DateTime.utc(1990, 5, 10),
      moonNirayanaLon: 200.0,
      targetDateUtc: DateTime.utc(2026, 12, 8),
    );

    expect(r.mahadashas, hasLength(9));
    expect(r.currentMahadasha, isNotNull);
    expect(r.currentAntardasha, isNotNull);
  });
}
