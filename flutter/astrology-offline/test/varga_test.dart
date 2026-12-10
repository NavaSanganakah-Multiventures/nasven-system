// Divisional chart (varga) mapping tests — D7, D9, D10 and D30.
// NASVEN Jyotish Offline. Pure Dart.

import 'package:flutter_test/flutter_test.dart';
import 'package:nasven_astrology_offline/engine/chart_calculator.dart';
import 'package:nasven_astrology_offline/engine/varga.dart';
import 'package:nasven_astrology_offline/report/report_varga.dart';
import 'package:nasven_astrology_offline/report/report_varga_all.dart';

ChartPayload _d1() => ChartCalculator.computeChart(
      type: ChartType.d1,
      utcTime: DateTime.utc(1990, 1, 1, 12),
      latitude: 23.1765,
      longitude: 75.7885,
    );

void main() {
  group('vargaRashi follows the Parashara rules', () {
    test('saptamsha starts from the same sign in odd, 7th in even', () {
      expect(VargaEngine.vargaRashi(3.0, 7), 0); // Aries 3° → Aries
      expect(VargaEngine.vargaRashi(5.0, 7), 1); // Aries 5° → Taurus
      expect(VargaEngine.vargaRashi(31.0, 7), 7); // Taurus 1° → Scorpio
      expect(VargaEngine.vargaRashi(35.0, 7), 8); // Taurus 5° → Sagittarius
    });

    test('navamsha starts from same / 9th / 5th by sign nature', () {
      expect(VargaEngine.vargaRashi(1.0, 9), 0); // Aries (chara) → Aries
      expect(VargaEngine.vargaRashi(31.0, 9), 9); // Taurus (sthira) → Capricorn
      expect(VargaEngine.vargaRashi(61.0, 9), 6); // Gemini (dual) → Libra
    });

    test('dashamsha starts from the same sign in odd, 9th in even', () {
      expect(VargaEngine.vargaRashi(0.0, 10), 0); // Aries 0° → Aries
      expect(VargaEngine.vargaRashi(4.0, 10), 1); // Aries 4° → Taurus
      expect(VargaEngine.vargaRashi(30.0, 10), 9); // Taurus 0° → Capricorn
      expect(VargaEngine.vargaRashi(33.5, 10), 10); // Taurus 3.5° → Aquarius
    });

    test('trimshamsha uses unequal parts and odd/even lords', () {
      expect(VargaEngine.vargaRashi(4.0, 30), 0); // Aries → Mars/Aries
      expect(VargaEngine.vargaRashi(6.0, 30), 10); // Aries → Saturn/Aquarius
      expect(VargaEngine.vargaRashi(12.0, 30), 8); // Aries → Jupiter/Sagittarius
      expect(VargaEngine.vargaRashi(20.0, 30), 2); // Aries → Mercury/Gemini
      expect(VargaEngine.vargaRashi(27.0, 30), 6); // Aries → Venus/Libra
      expect(VargaEngine.vargaRashi(34.0, 30), 1); // Taurus → Venus/Taurus
      expect(VargaEngine.vargaRashi(38.0, 30), 5); // Taurus → Mercury/Virgo
      expect(VargaEngine.vargaRashi(44.0, 30), 11); // Taurus → Jupiter/Pisces
      expect(VargaEngine.vargaRashi(52.0, 30), 9); // Taurus → Saturn/Capricorn
      expect(VargaEngine.vargaRashi(57.0, 30), 7); // Taurus → Mars/Scorpio
    });
  });

  test('buildChart relabels bodies by the varga rule', () {
    final ChartPayload d1 = _d1();
    for (final int d in <int>[7, 9, 10, 30]) {
      final ChartPayload varga = VargaEngine.buildChart(d1, d);
      // `vargaRashi` is 0-based; `PlanetPosition.rashi` / `lagnaRashi` are 1-based.
      expect(
        varga.lagnaRashi,
        VargaEngine.vargaRashi(d1.planets['lagna']!.nirayanaLon, d) + 1,
      );
      for (final String id in <String>[
        'sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn', 'rahu', 'ketu',
      ]) {
        expect(
          varga.planets[id]!.rashi,
          VargaEngine.vargaRashi(d1.planets[id]!.nirayanaLon, d) + 1,
          reason: '$id in D$d',
        );
      }
    }
  });

  test('printed report varga table carries D7, D9, D10 and D30', () {
    final ChartPayload d1 = _d1();
    final String html = buildVargaSection(d1);
    for (final String column in <String>['D7', 'D9', 'D10', 'D30']) {
      expect(html, contains('<th>$column</th>'));
    }
    for (final String id in <String>[
      'sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn', 'rahu', 'ketu',
    ]) {
      expect(html, contains(d1.planets[id]!.nameHindi));
    }
    expect(html, isNot(contains('—</td><td>—</td><td>—</td><td>—')));
  });

  test('all-varga report carries all sixteen charts and escapes the name', () {
    final ChartPayload d1 = _d1();
    final String html =
        buildAllVargaReportHtml(d1: d1, clientName: 'Test & <Jataka>');
    for (final VargaInfo v in vargaList) {
      expect(html, contains(v.nameHindi), reason: 'missing ${v.nameHindi}');
    }
    expect('<svg'.allMatches(html).length, vargaList.length);
    expect(html, contains('Test &amp; &lt;Jataka&gt;'));
    expect(html, isNot(contains('<Jataka>')));
    expect(html, contains('लग्न'));
    expect(html, contains(d1.planets['sun']!.nameHindi));
  });
}
