// Jaimini Chara Dasha tests. NASVEN Jyotish Offline. Pure Dart.

import 'package:flutter_test/flutter_test.dart';
import 'package:nasven_astrology_offline/engine/chara_dasha.dart';
import 'package:nasven_astrology_offline/engine/chart_calculator.dart';

// New Delhi, 5 Nov 2001, 10:30 IST = 05:00 UTC; signs and durations match the
// livepanditji.com worked example (lagna Sagittarius, backward order, 97 y).
const Map<String, int> _signs = <String, int>{
  'sun': 7, 'moon': 3, 'mars': 10, 'mercury': 7, 'jupiter': 3,
  'venus': 7, 'saturn': 2, 'rahu': 3, 'ketu': 9,
};

CharaDashaResult _published() => CharaDashaResult.fromRashis(
      lagnaRashi: 9,
      rashis: _signs,
      birthUtc: DateTime.utc(2001, 11, 5, 5),
    );

void main() {
  test('published example: backward order, durations and total', () {
    final CharaDashaResult r = _published();
    expect(r.forward, isFalse);
    expect(r.totalYears, 97);
    expect(r.periods.map((CharaDashaPeriod p) => p.rashi).toList(),
        <int>[9, 8, 7, 6, 5, 4, 3, 2, 1, 12, 11, 10]);
    expect(r.periods.map((CharaDashaPeriod p) => p.years).toList(),
        <int>[7, 4, 12, 12, 10, 2, 5, 6, 11, 10, 9, 9]);
  });

  test('two-lord signs pick the BPHS lord', () {
    final CharaDashaResult r = _published();
    final CharaDashaPeriod scorpio = r.periods[1];
    expect(scorpio.lordId, 'mars'); // exalted Mars in Capricorn wins
    expect(scorpio.years, 4);
    expect(scorpio.note, contains('उच्च'));

    final CharaDashaPeriod aquarius = r.periods[10];
    expect(aquarius.lordId, 'rahu'); // Moon and Jupiter beside Rahu in Gemini
    expect(aquarius.years, 9);
    expect(aquarius.note, contains('सह-स्वामी चयन'));
  });

  test('forward order when the 9th sign is direct, and own-sign years', () {
    final CharaDashaResult r = CharaDashaResult.fromRashis(
      lagnaRashi: 1, // 9th from Aries is Sagittarius -> forward
      rashis: <String, int>{
        'sun': 5, 'moon': 4, 'mars': 1, 'mercury': 6, 'jupiter': 9,
        'venus': 7, 'saturn': 10, 'rahu': 11, 'ketu': 8,
      },
      birthUtc: DateTime.utc(2000, 1, 1),
    );
    expect(r.forward, isTrue);
    expect(r.periods.map((CharaDashaPeriod p) => p.rashi).toList(),
        List<int>.generate(12, (int i) => i + 1));
    expect(r.periods.first.years, 12); // Mars in its own Aries
    expect(r.periods.first.note, 'स्वगृही');
  });

  test('periods are contiguous from the birth moment', () {
    final DateTime birth = DateTime.utc(2001, 11, 5, 5);
    final CharaDashaResult r = _published();
    expect(r.periods.first.startUtc, birth);
    for (int i = 1; i < r.periods.length; i++) {
      expect(r.periods[i].startUtc, r.periods[i - 1].endUtc);
    }
    expect(r.currentAt(birth)!.rashi, 9);
    expect(r.currentAt(r.periods.first.endUtc)!.rashi, 8);
    expect(r.currentAt(r.periods.last.endUtc), isNull);
  });

  test('integration: ephemeris chart reproduces the published sky', () {
    final DateTime birth = DateTime.utc(2001, 11, 5, 5);
    final ChartPayload chart = ChartCalculator.computeChart(
      type: ChartType.d1,
      utcTime: birth,
      latitude: 28.6139,
      longitude: 77.2090,
    );
    final CharaDashaResult r = CharaDashaResult.calculate(chart: chart, birthUtc: birth);

    expect(chart.lagnaRashi, 9); // Sagittarius
    expect(chart.planets['sun']!.rashi, 7); // Libra
    expect(chart.planets['moon']!.rashi, 3); // Gemini
    expect(r.periods, hasLength(12));
    expect(r.periods.first.startUtc, birth);
    for (int i = 1; i < r.periods.length; i++) {
      expect(r.periods[i].startUtc, r.periods[i - 1].endUtc);
    }
  });
}
