// Shadbala fixes (Dec 2026 audit): digbala from the lagna bhava, kala's
// paksha direction, nathonnatha's zero for the weak half, the scaled
// required minima, and birth-moment evaluation.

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
    test('required minima are scaled to this implementation, not absolute', () {
      for (final String id in <String>[
        'sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn',
      ]) {
        final double required = ShadbalaEngine.requiredRupas[id]!;
        expect(required, greaterThan(3.0), reason: '$id minimum unreachable-low');
        expect(required, lessThan(6.0), reason: '$id minimum is still impossible');
      }
      // Sun: 6.5 of a classical 8-rūpa scale, carried onto the 6.5-rūpa
      // ceiling of this implementation.
      expect(ShadbalaEngine.requiredRupas['sun'], closeTo(5.28125, 1e-6));
    });

    test('digbala is measured from the lagna bhava, not a fixed rashi', () {
      // Taurus lagna: the Sun is strongest in the 10th, Aquarius.
      expect(
        ShadbalaEngine.digBalaFor(
            planetRashi: 11, lagnaRashi: 2, strongHouse: 10),
        60.0,
      );
      expect(
        ShadbalaEngine.digBalaFor(
            planetRashi: 10, lagnaRashi: 2, strongHouse: 10),
        50.0,
      );
      expect(
        ShadbalaEngine.digBalaFor(
            planetRashi: 5, lagnaRashi: 2, strongHouse: 10),
        0.0,
      );
      // Libra lagna: the Sun's 10th is Cancer. The old fixed-rashi mapping
      // looked at Capricorn and gave a perfectly strong Sun zero here.
      expect(
        ShadbalaEngine.digBalaFor(
            planetRashi: 4, lagnaRashi: 7, strongHouse: 10),
        60.0,
      );
    });

    test('paksha favours benefics in shukla and malefics in krishna', () {
      final DateTime t = DateTime.utc(2026, 6, 15, 12);
      final ChartPayload c = _chartAt(t);
      final double moonLon = c.planets['moon']!.nirayanaLon;
      final double sunLon = c.planets['sun']!.nirayanaLon;
      final double phase = (moonLon - sunLon) % 360;
      final double beneficPaksha = (phase / 180.0).clamp(0.0, 1.0) * 60.0;

      // Venus: benefic and strong by day, so kala = 60 (nathonnatha) + paksha.
      final BalaRow venus = _row(c, t, 'शुक्र', dayBirth: true);
      expect(venus.kala - 60.0, closeTo(beneficPaksha, 1e-6));

      // Mars: malefic and strong at night, so by day nathonnatha is 0 and the
      // paksha term is inverted.
      final BalaRow mars = _row(c, t, 'मंगल', dayBirth: true);
      expect(mars.kala, closeTo(60.0 - beneficPaksha, 1e-6));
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
        expect(row.rupas, inInclusiveRange(-1.0, 12.0),
            reason: '${row.grahaHindi} rupas out of band: ${row.rupas}');
        expect(row.required, greaterThan(0));
      }
    });
  });
}
