// Research rows: true/mean/aphelion/perihelion must all be usable.

import 'package:flutter_test/flutter_test.dart';
import 'package:nasven_astrology_offline/engine/graha_research.dart';

void main() {
  test('rows cover the nine grahas and the two outer planets', () {
    final GrahaResearchResult result = GrahaResearchEngine.calculate(
      utc: DateTime.utc(2026, 10, 16, 9, 47, 35),
      latitude: 23.85,
      longitude: 77.03,
    );

    expect(result.rows, hasLength(11));
    expect(result.rows.where((GrahaResearchRow r) => !r.outer), hasLength(9));
    expect(result.rows.where((GrahaResearchRow r) => r.outer), hasLength(2));

    for (final GrahaResearchRow row in result.rows) {
      expect(row.trueLon, inInclusiveRange(0, 360), reason: row.id);
      expect(row.meanLon, inInclusiveRange(0, 360), reason: row.id);
      if (row.hasMandoch) {
        expect(row.mandoch, inInclusiveRange(0, 360), reason: row.id);
        expect(row.sheeghroch, inInclusiveRange(0, 360), reason: row.id);
        expect((row.mandoch - row.sheeghroch).abs(), closeTo(180.0, 0.01),
            reason: row.id);
      }
    }

    expect(result.ayanamsa, closeTo(24.2, 0.2));
    expect(result.lagnaRashi, inInclusiveRange(1, 12));
  });
}
