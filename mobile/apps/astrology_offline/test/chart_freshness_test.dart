// The staleness law: a chart is only reusable from the build that made it.

import 'package:flutter_test/flutter_test.dart';
import 'package:nasven_astrology_offline/engine/chart_freshness.dart';
import 'package:nasven_astrology_offline/engine/constants.dart';

void main() {
  group('Chart freshness law', () {
    test('a chart from the current engine build is reused', () {
      expect(ChartFreshness.isFresh(engineVersion), isTrue);
      expect(ChartFreshness.decide(engineVersion), ChartDecision.reuse);
    });

    test('a chart from an older build is recomputed, never reused', () {
      expect(ChartFreshness.decide('0.9.9'), ChartDecision.recompute);
      expect(ChartFreshness.decide('1.0'), ChartDecision.recompute);
      expect(ChartFreshness.decide(''), ChartDecision.recompute);
    });

    test('a newer build is recomputed too — equality, not ordering', () {
      // A downgrade must not serve numbers made by code that is not running.
      expect(ChartFreshness.isFresh('99.0.0'), isFalse);
      expect(ChartFreshness.decide('99.0.0'), ChartDecision.recompute);
    });
  });
}
