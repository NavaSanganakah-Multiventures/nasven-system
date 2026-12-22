// अष्टकवर्ग — Bhinnashtakavarga (BAV) and Sarvashtakavarga (SAV).
//
// For each graha the classical tables say, "counted from this reference, the
// graha gives a bindu in these houses". The tables below are the standard
// Parashara tables (8 references: seven grahas + lagna). SAV is the sum of the
// seven grahas' BAV for each rashi, and always totals 337 bindus.

import 'ephemeris.dart';
import 'chart_calculator.dart';

/// Houses (1-based, counted from the reference) where each graha gives a bindu.
const Map<String, Map<String, List<int>>> ashtakavargaTables = <String, Map<String, List<int>>>{
  'sun': <String, List<int>>{
    'sun': <int>[1, 2, 4, 7, 8, 9, 10, 11],
    'moon': <int>[3, 6, 10, 11],
    'mars': <int>[1, 2, 4, 7, 8, 9, 10, 11],
    'mercury': <int>[3, 5, 6, 9, 10, 11, 12],
    'jupiter': <int>[5, 6, 9, 11],
    'venus': <int>[6, 7, 12],
    'saturn': <int>[1, 2, 4, 7, 8, 9, 10, 11],
    'lagna': <int>[3, 4, 6, 10, 11, 12],
  },
  'moon': <String, List<int>>{
    'sun': <int>[3, 6, 7, 8, 10, 11],
    // The own-reference row is 1,3,6,7,10,11 — an extra 9 here made the
    // Bhinnashtakavarga total 50 instead of 49 and the SAV 338 instead of 337.
    'moon': <int>[1, 3, 6, 7, 10, 11],
    'mars': <int>[2, 3, 5, 6, 9, 10, 11],
    'mercury': <int>[1, 3, 4, 5, 7, 8, 10, 11],
    'jupiter': <int>[1, 4, 7, 8, 10, 11, 12],
    'venus': <int>[3, 4, 5, 7, 9, 10, 11],
    'saturn': <int>[3, 5, 6, 11],
    'lagna': <int>[3, 6, 10, 11],
  },
  'mars': <String, List<int>>{
    'sun': <int>[3, 5, 6, 10, 11],
    'moon': <int>[3, 6, 11],
    'mars': <int>[1, 2, 4, 7, 8, 10, 11],
    'mercury': <int>[3, 5, 6, 11],
    'jupiter': <int>[6, 10, 11, 12],
    'venus': <int>[6, 8, 11, 12],
    'saturn': <int>[1, 4, 7, 8, 9, 10, 11],
    'lagna': <int>[1, 3, 6, 10, 11],
  },
  'mercury': <String, List<int>>{
    'sun': <int>[5, 6, 9, 11, 12],
    'moon': <int>[2, 4, 6, 8, 10, 11],
    'mars': <int>[1, 2, 4, 7, 8, 9, 10, 11],
    'mercury': <int>[1, 3, 5, 6, 9, 10, 11, 12],
    'jupiter': <int>[6, 8, 11, 12],
    'venus': <int>[1, 2, 3, 4, 5, 8, 9, 11],
    'saturn': <int>[1, 2, 4, 7, 8, 9, 10, 11],
    'lagna': <int>[1, 2, 4, 6, 8, 10, 11],
  },
  'jupiter': <String, List<int>>{
    'sun': <int>[1, 2, 3, 4, 7, 8, 9, 10, 11],
    'moon': <int>[2, 5, 7, 9, 11],
    'mars': <int>[1, 2, 4, 7, 8, 10, 11],
    'mercury': <int>[1, 2, 4, 5, 6, 9, 10, 11],
    'jupiter': <int>[1, 2, 3, 4, 7, 8, 10, 11],
    'venus': <int>[2, 5, 6, 9, 10, 11],
    'saturn': <int>[3, 5, 6, 12],
    'lagna': <int>[1, 2, 4, 5, 6, 7, 9, 10, 11],
  },
  'venus': <String, List<int>>{
    'sun': <int>[8, 11, 12],
    'moon': <int>[1, 2, 3, 4, 5, 8, 9, 11, 12],
    // BPHS (Pathak v.7 & Santhanam Ch. 66): Venus from Mars = 3,5,6,9,11,12.
    'mars': <int>[3, 5, 6, 9, 11, 12],
    'mercury': <int>[3, 5, 6, 9, 11],
    'jupiter': <int>[5, 8, 9, 10, 11],
    'venus': <int>[1, 2, 3, 4, 5, 8, 9, 10, 11],
    'saturn': <int>[3, 4, 5, 8, 9, 10, 11],
    'lagna': <int>[1, 2, 3, 4, 5, 8, 9, 11],
  },
  'saturn': <String, List<int>>{
    'sun': <int>[1, 2, 4, 7, 8, 10, 11],
    'moon': <int>[3, 6, 11],
    'mars': <int>[3, 5, 6, 10, 11, 12],
    'mercury': <int>[6, 8, 9, 10, 11, 12],
    'jupiter': <int>[5, 6, 11, 12],
    'venus': <int>[6, 11, 12],
    'saturn': <int>[3, 5, 6, 11],
    'lagna': <int>[1, 3, 4, 6, 10, 11],
  },
};

const List<String> ashtakavargaGrahas = <String>[
  'sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn',
];

class AshtakavargaResult {
  const AshtakavargaResult({required this.bav, required this.sav, required this.total});

  /// graha → 12 bindu counts, index 0 = मेष.
  final Map<String, List<int>> bav;

  /// Sarvashtakavarga total per rashi, index 0 = मेष.
  final List<int> sav;

  final int total;

  int bavInRashi(String graha, int rashi) => (bav[graha] ?? const <int>[]).elementAtOrNull(rashi - 1) ?? 0;

  int savInRashi(int rashi) => sav.elementAtOrNull(rashi - 1) ?? 0;
}

class AshtakavargaEngine {
  const AshtakavargaEngine._();

  static AshtakavargaResult calculate(ChartPayload chart) {
    final Map<String, List<int>> bav = <String, List<int>>{};

    for (final String graha in ashtakavargaGrahas) {
      final List<int> bindus = List<int>.filled(12, 0);
      final Map<String, List<int>> table = ashtakavargaTables[graha]!;

      for (final MapEntry<String, List<int>> ref in table.entries) {
        final PlanetPosition? from = chart.planets[ref.key];
        if (from == null) continue;
        final int baseRashi = from.rashi; // 1..12
        for (final int house in ref.value) {
          final int rashi = ((baseRashi - 1 + house - 1) % 12) + 1;
          bindus[rashi - 1] += 1;
        }
      }
      bav[graha] = bindus;
    }

    final List<int> sav = List<int>.filled(12, 0);
    for (final List<int> bindus in bav.values) {
      for (int i = 0; i < 12; i++) {
        sav[i] += bindus[i];
      }
    }

    final int total = sav.fold(0, (int a, int b) => a + b);
    return AshtakavargaResult(bav: bav, sav: sav, total: total);
  }

  /// Bindu strength label used in the UI.
  static String strengthLabel(int bindus) {
    if (bindus >= 8) return 'अति उत्तम';
    if (bindus >= 6) return 'उत्तम';
    if (bindus >= 4) return 'सामान्य';
    if (bindus >= 2) return 'कमज़ोर';
    return 'अति कमज़ोर';
  }
}
