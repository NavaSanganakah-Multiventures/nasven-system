// Jaimini Chara Dasha (चर दशा) — signs as periods. Sources: BPHS 46.155-167
// and Jaimini Sutras 1.1.25-28 (Santhanam/Rao). A sign lasts as many years as
// the inclusive count from it to its lord, in the sign's own direction
// (Aries..Gemini, Libra..Sagittarius forward; rest backward); a lord at home
// gives 12, exalted +1, debilitated -1 (nodes exempt). Scorpio and Aquarius
// use BPHS's ladder (both home 12, one home -> the other, else the stronger
// sign by exaltation, grahas beside it, dual>fixed>movable, larger number).
// Periods start at the lagna, forward unless the 9th sign is in the 2nd/4th
// group; antardashas are omitted. Matches the 5 Nov 2001 Delhi example (97 y).

import 'chart_calculator.dart';
import 'constants.dart';
import 'ephemeris.dart';

const double _daysPerYear = 365.24219, _msPerDay = 86400000;

const Map<int, List<String>> _lords = <int, List<String>>{
  1: <String>['mars'], 2: <String>['venus'], 3: <String>['mercury'],
  4: <String>['moon'], 5: <String>['sun'], 6: <String>['mercury'],
  7: <String>['venus'], 8: <String>['mars', 'ketu'], 9: <String>['jupiter'],
  10: <String>['saturn'], 11: <String>['saturn', 'rahu'], 12: <String>['jupiter'],
};

const Map<String, String> _names = <String, String>{
  'sun': 'सूर्य', 'moon': 'चंद्र', 'mars': 'मंगल', 'mercury': 'बुध',
  'jupiter': 'गुरु', 'venus': 'शुक्र', 'saturn': 'शनि', 'rahu': 'राहु', 'ketu': 'केतु',
};

const Map<String, int> _exaltation = <String, int>{
  'sun': 1, 'moon': 2, 'mars': 10, 'mercury': 6, 'jupiter': 4, 'venus': 12, 'saturn': 7,
};
const Map<String, int> _debilitation = <String, int>{
  'sun': 7, 'moon': 8, 'mars': 4, 'mercury': 12, 'jupiter': 10, 'venus': 6, 'saturn': 1,
};
const Set<int> _forwardSigns = <int>{1, 2, 3, 7, 8, 9};

class CharaDashaPeriod {
  const CharaDashaPeriod({
    required this.rashi,
    required this.years,
    required this.lordId,
    required this.startUtc,
    required this.endUtc,
    required this.note,
  });

  final int rashi; // 1..12
  final int years;
  final String lordId;
  final DateTime startUtc;
  final DateTime endUtc;
  final String note; // स्वगृही / उच्च / नीच / सह-स्वामी चयन, or empty

  String get rashiName => rashiNamesHindi[rashi - 1];
  String get lordName => _names[lordId] ?? lordId;

  bool contains(DateTime utc) => !utc.isBefore(startUtc) && utc.isBefore(endUtc);
}

class CharaDashaResult {
  const CharaDashaResult({required this.lagnaRashi, required this.forward, required this.periods});

  final int lagnaRashi;
  final bool forward;
  final List<CharaDashaPeriod> periods;

  int get totalYears => periods.fold<int>(0, (int a, CharaDashaPeriod p) => a + p.years);

  CharaDashaPeriod? currentAt(DateTime utc) {
    for (final CharaDashaPeriod p in periods) {
      if (p.contains(utc)) return p;
    }
    return null;
  }

  static CharaDashaResult calculate({
    required ChartPayload chart,
    required DateTime birthUtc,
  }) {
    final Map<String, int> rashis = <String, int>{
      for (final MapEntry<String, PlanetPosition> e in chart.planets.entries) e.key: e.value.rashi,
    };
    return fromRashis(lagnaRashi: chart.lagnaRashi, rashis: rashis, birthUtc: birthUtc);
  }

  /// Testable core: one sidereal sign (1..12) per body.
  static CharaDashaResult fromRashis({
    required int lagnaRashi,
    required Map<String, int> rashis,
    required DateTime birthUtc,
  }) {
    for (final String id in _names.keys) {
      if (!rashis.containsKey(id)) throw ArgumentError('Missing rashi for $id');
    }
    final bool forward = _forwardSigns.contains(((lagnaRashi - 1 + 8) % 12) + 1);
    final List<CharaDashaPeriod> periods = <CharaDashaPeriod>[];
    DateTime cursor = birthUtc.toUtc();
    int sign = lagnaRashi;
    for (int i = 0; i < 12; i++) {
      final _LordChoice choice = _chooseLord(sign, rashis);
      final int years = _yearsFor(sign, choice, rashis);
      final DateTime end =
          cursor.add(Duration(milliseconds: (years * _daysPerYear * _msPerDay).round()));
      periods.add(CharaDashaPeriod(
        rashi: sign, years: years, lordId: choice.id,
        startUtc: cursor, endUtc: end, note: _noteFor(sign, choice, rashis),
      ));
      cursor = end;
      sign = forward ? (sign % 12) + 1 : ((sign - 2 + 12) % 12) + 1;
    }
    return CharaDashaResult(lagnaRashi: lagnaRashi, forward: forward, periods: periods);
  }

  static _LordChoice _chooseLord(int sign, Map<String, int> rashis) {
    final List<String> candidates = _lords[sign]!;
    if (candidates.length == 1) return _LordChoice(candidates.first, false);

    final List<String> home = candidates.where((String id) => rashis[id] == sign).toList();
    if (home.length == 2) return _LordChoice(candidates.first, true);
    if (home.length == 1) {
      return _LordChoice(candidates.firstWhere((String id) => id != home.first), false);
    }

    // Both lords elsewhere: exaltation first, then the BPHS strength ladder.
    final int a = rashis[candidates[0]]!, b = rashis[candidates[1]]!;
    final bool exaltedA = _signHasExalted(a, rashis), exaltedB = _signHasExalted(b, rashis);
    if (exaltedA != exaltedB) {
      return _LordChoice(exaltedA ? candidates[0] : candidates[1], false);
    }
    return _LordChoice(
      _compareSigns(a, b, candidates[0], candidates[1], rashis) >= 0
          ? candidates[0]
          : candidates[1],
      false,
    );
  }

  static int _yearsFor(int sign, _LordChoice choice, Map<String, int> rashis) {
    if (choice.bothHome) return 12;
    final int lordSign = rashis[choice.id]!;
    int years = lordSign == sign ? 12 : _count(sign, lordSign, _forwardSigns.contains(sign));
    if (_exaltation[choice.id] == lordSign) years += 1;
    if (_debilitation[choice.id] == lordSign) years -= 1;
    return years;
  }

  static String _noteFor(int sign, _LordChoice choice, Map<String, int> rashis) {
    if (choice.bothHome) return 'दोनों स्वामी स्वगृही';
    final List<String> parts = <String>[];
    if (_lords[sign]!.length > 1) parts.add('सह-स्वामी चयन');
    final int lordSign = rashis[choice.id]!;
    if (lordSign == sign) parts.add('स्वगृही');
    if (_exaltation[choice.id] == lordSign) parts.add('उच्च');
    if (_debilitation[choice.id] == lordSign) parts.add('नीच');
    return parts.join(' · ');
  }

  static bool _signHasExalted(int sign, Map<String, int> rashis) => rashis.entries
      .any((MapEntry<String, int> e) => e.value == sign && _exaltation[e.key] == sign);

  static int _compareSigns(
      int a, int b, String lordA, String lordB, Map<String, int> rashis) {
    int beside(int sign, String lord) => rashis.entries
        .where((MapEntry<String, int> e) =>
            e.value == sign && e.key != lord && e.key != 'lagna')
        .length;
    final int besideA = beside(a, lordA), besideB = beside(b, lordB);
    if ((besideA > 0) != (besideB > 0)) return besideA > 0 ? 1 : -1;
    if (besideA != besideB) return besideA > besideB ? 1 : -1;
    final int natureA = (a - 1) % 3, natureB = (b - 1) % 3; // movable/fixed/dual
    if (natureA != natureB) return natureA > natureB ? 1 : -1;
    if (a != b) return a > b ? 1 : -1;
    return 0;
  }

  /// Inclusive count from [from] to [to] along the zodiac or against it.
  static int _count(int from, int to, bool forward) {
    int diff = forward ? to - from : from - to;
    if (diff < 0) diff += 12;
    return diff + 1;
  }
}

class _LordChoice {
  const _LordChoice(this.id, this.bothHome);

  final String id;
  final bool bothHome;
}
