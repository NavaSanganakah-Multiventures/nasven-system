// Shadbala fixes (Dec 2026 audit): digbala direction, Sun minimum,
// Mercury's both-times kala, and birth-moment evaluation.
//
// Digbala was inverted (0 at the planet's strongest rashi, 60 opposite);
// the Sun's required minimum was 5.0 rupas instead of BPHS 6.5; and the
// analysis screen evaluated kala/cheshta for *today*, not the birth.

import 'package:flutter_test/flutter_test.dart';
import 'package:nasven_astrology_offline/engine/chart_calculator.dart';
import 'package:nasven_astrology_offline/engine/shadbala.dart';

ChartPayload _chartAt(DateTime utc) => ChartCalculator.computeChart(
      type: ChartType.d1,
      utcTime: utc,
      latitude: 28.6139,
      longitude: 77.209,
    );

BalaRow _row(ChartPayload chart, DateTime utc, String hindi, {bool? dayBirth}) {
  final ShadbalaResult r =
      ShadbalaEngine.calculate(chart, utcTime: utc, dayBirth: dayBirth);
  return r.rows.firstWhere((BalaRow b) => b.grahaHindi == hindi);
}

void main() {
  group('Shadbala (Dec 2026 audit fixes)', () {
    test('required minima match BPHS (Sun 6.5 rupas)', () {
      expect(ShadbalaEngine.requiredRupas['sun'], 6.5);
      expect(ShadbalaEngine.requiredRupas['moon'], 6.0);
      expect(ShadbalaEngine.requiredRupas['mercury'], 7.0);
      expect(ShadbalaEngine.requiredRupas['saturn'], 5.0);
    });

    test('digbala peaks at the target rashi and fades opposite', () {
      // Mid-January: Sun in Capricorn (rashi 10) — its digbala rashi.
      final DateTime jan = DateTime.utc(2026, 1, 15, 12);
      expect(_row(_chartAt(jan), jan, 'सूर्य').dig, 60.0);
      // Late July: Sun in Cancer (rashi 4), opposite Capricorn.
      final DateTime jul = DateTime.utc(2026, 7, 25, 12);
      expect(_row(_chartAt(jul), jul, 'सूर्य').dig, 0.0);
      // Mars also peaks in rashi 10; Jupiter/Mercury in rashi 1.
      expect(_row(_chartAt(jan), jan, 'मंगल').dig,
          greaterThanOrEqualTo(50.0) /* Mars is near Capricorn in Jan too */);
    });

    test('Mercury kala is day/night independent; Sun cheshta is zero', () {
      final DateTime t = DateTime.utc(2026, 6, 15, 12);
      final ChartPayload c = _chartAt(t);
      expect(_row(c, t, 'बुध', dayBirth: true).kala,
          _row(c, t, 'बुध', dayBirth: false).kala);
      expect(_row(c, t, 'सूर्य').cheshta, 0.0);
      expect(_row(c, t, 'चन्द्र').cheshta, 0.0);
    });

    test('totals stay in a sane band for a real chart', () {
      final DateTime t = DateTime.utc(1990, 6, 15, 4, 30);
      final ShadbalaResult r =
          ShadbalaEngine.calculate(_chartAt(t), utcTime: t, dayBirth: true);
      expect(r.rows, hasLength(7));
      for (final BalaRow row in r.rows) {
        expect(row.rupas, inInclusiveRange(2.0, 12.0),
            reason: '${row.grahaHindi} rupas out of band: ${row.rupas}');
      }
    });
  });
}
