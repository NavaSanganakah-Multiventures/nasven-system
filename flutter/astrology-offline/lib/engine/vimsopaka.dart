// विंशोपक बल — how strong is each graha across the vargas?
//
// Every graha is scored in fifteen divisional charts. Each varga carries a
// classical weight that adds up to 20; the graha's dignity in that varga
// (exalted / own / friend / neutral / enemy / debilitated) scales the weight.

import 'chart_calculator.dart';
import 'varga.dart';

/// Shodashavarga (sixteen-varga) weights, summing to 20.
///
/// D4 was missing from this table, so the total was 19.5 while the UI and the
/// classical scheme both say 20. D4 (चतुर्थांश) carries 0.5.
const Map<int, double> vimsopakaWeights = <int, double>{
  1: 3.5, 2: 1.0, 3: 1.0, 4: 0.5, 7: 0.5, 9: 3.0, 10: 0.5, 12: 0.5,
  16: 2.0, 20: 0.5, 24: 0.5, 27: 0.5, 30: 1.0, 40: 0.5, 45: 0.5, 60: 4.0,
};

const Map<String, List<int>> _ownSigns = <String, List<int>>{
  'sun': <int>[5],
  'moon': <int>[4],
  'mars': <int>[1, 8],
  'mercury': <int>[3, 6],
  'jupiter': <int>[9, 12],
  'venus': <int>[2, 7],
  'saturn': <int>[10, 11],
};

const Map<String, int> _exaltation = <String, int>{
  'sun': 1, 'moon': 2, 'mars': 10, 'mercury': 6, 'jupiter': 4, 'venus': 12, 'saturn': 7,
};

const Map<String, int> _debilitation = <String, int>{
  'sun': 7, 'moon': 8, 'mars': 4, 'mercury': 12, 'jupiter': 10, 'venus': 6, 'saturn': 1,
};

/// Natural friends (स्वाभाविक मित्र) of each graha.
const Map<String, List<String>> _friends = <String, List<String>>{
  'sun': <String>['moon', 'mars', 'jupiter'],
  'moon': <String>['sun', 'mercury'],
  'mars': <String>['sun', 'moon', 'jupiter'],
  'mercury': <String>['sun', 'venus'],
  'jupiter': <String>['sun', 'moon', 'mars'],
  'venus': <String>['mercury', 'saturn'],
  'saturn': <String>['mercury', 'venus'],
};

const Map<String, List<String>> _enemies = <String, List<String>>{
  'sun': <String>['venus', 'saturn'],
  'moon': <String>[],
  'mars': <String>['mercury'],
  'mercury': <String>['moon'],
  'jupiter': <String>['mercury', 'venus'],
  'venus': <String>['sun', 'moon'],
  'saturn': <String>['sun', 'moon', 'mars'],
};

const Map<String, String> _grahaHindi = <String, String>{
  'sun': 'सूर्य', 'moon': 'चन्द्र', 'mars': 'मंगल', 'mercury': 'बुध',
  'jupiter': 'गुरु', 'venus': 'शुक्र', 'saturn': 'शनि',
};

/// Rashi (1..12) → its lord.
String rashiLord(int rashi) {
  const List<String> lords = <String>[
    'mars', 'venus', 'mercury', 'moon', 'sun', 'mercury',
    'venus', 'mars', 'jupiter', 'saturn', 'saturn', 'jupiter',
  ];
  if (rashi < 1 || rashi > 12) return 'sun';
  return lords[rashi - 1];
}

class VimsopakaRow {
  const VimsopakaRow({
    required this.grahaHindi,
    required this.score,
    required this.bestVarga,
    required this.worstVarga,
  });

  final String grahaHindi;
  final double score;
  final String bestVarga;
  final String worstVarga;

  String get grade {
    if (score >= 17) return 'उत्तम';
    if (score >= 15) return 'अच्छा';
    if (score >= 10) return 'मध्यम';
    return 'कमज़ोर';
  }

  int get tone => score >= 17 ? 1 : (score >= 15 ? 1 : (score >= 10 ? 2 : 3));
}

class VimsopakaResult {
  const VimsopakaResult({required this.rows});

  final List<VimsopakaRow> rows;

  VimsopakaRow? get strongest {
    if (rows.isEmpty) return null;
    return rows.reduce((VimsopakaRow a, VimsopakaRow b) => a.score >= b.score ? a : b);
  }
}

class VimsopakaEngine {
  const VimsopakaEngine._();

  static double _dignityFactor(String graha, int rashi) {
    if (_exaltation[graha] == rashi) return 1.0;
    if (_debilitation[graha] == rashi) return 0.0;
    if ((_ownSigns[graha] ?? const <int>[]).contains(rashi)) return 1.0;
    final String lord = rashiLord(rashi);
    if ((_friends[graha] ?? const <String>[]).contains(lord)) return 0.75;
    if ((_enemies[graha] ?? const <String>[]).contains(lord)) return 0.25;
    return 0.5;
  }

  /// Public form of the dignity rule, so the table can be tested directly.
  static double dignityFactor(String graha, int rashi) =>
      _dignityFactor(graha, rashi);

  static VimsopakaResult calculate(ChartPayload d1) {
    // One chart per varga, then read every graha from it.
    final Map<int, ChartPayload> charts = <int, ChartPayload>{
      for (final int d in vimsopakaWeights.keys) d: VargaEngine.buildChart(d1, d),
    };

    final List<VimsopakaRow> rows = <VimsopakaRow>[];
    for (final String graha in _grahaHindi.keys) {
      double total = 0;
      double best = -1;
      double worst = 2;
      String bestVarga = '—';
      String worstVarga = '—';

      for (final MapEntry<int, double> w in vimsopakaWeights.entries) {
        final ChartPayload chart = charts[w.key]!;
        final int? rashi = chart.planets[graha]?.rashi;
        if (rashi == null) continue;
        final double factor = _dignityFactor(graha, rashi);
        total += factor * w.value;

        final String label = _vargaLabel(w.key);
        if (factor > best) {
          best = factor;
          bestVarga = label;
        }
        if (factor < worst) {
          worst = factor;
          worstVarga = label;
        }
      }

      rows.add(VimsopakaRow(
        grahaHindi: _grahaHindi[graha]!,
        score: total,
        bestVarga: bestVarga,
        worstVarga: worstVarga,
      ));
    }

    rows.sort((VimsopakaRow a, VimsopakaRow b) => b.score.compareTo(a.score));
    return VimsopakaResult(rows: rows);
  }

  static String _vargaLabel(int divisions) {
    for (final VargaInfo v in vargaList) {
      if (v.divisions == divisions) return v.nameHindi;
    }
    return 'D$divisions';
  }
}
