// Mangal dosha analysis with classical cancellations (parihara).
//
// Houses 1, 2, 4, 7, 8, 12 from Lagna/Moon/Venus are dosha houses, with
// house-sign exceptions and cancellations: Mars in own/exalted sign,
// Jupiter conjunct or aspecting Mars (5/7/9), Mars conjunct the Moon.
// The mutual rule (both partners net manglik cancels both) is applied by
// the caller. Rule set verified against published implementations, Dec 2026.

import 'ephemeris.dart';

class MangalVerdict {
  const MangalVerdict({required this.present, required this.detail});

  /// Net dosha after exceptions/cancellations (before the mutual rule).
  final bool present;
  final String detail;
}

class MangalDosha {
  const MangalDosha._();

    /// Mars in 1, 2, 4, 7, 8 or 12 from Lagna/Moon/Venus, with the classical
    /// house-sign exceptions and cancellations (own/exalted Mars, Jupiter
    /// conjunction or aspect on Mars, Mars conjunct the Moon). Returns the
    /// net verdict plus a Hindi detail line for the match screen.
    static MangalVerdict analyse({
      required PlanetPosition moon,
      required PlanetPosition mars,
      PlanetPosition? lagna,
      PlanetPosition? venus,
      PlanetPosition? jupiter,
    }) {
      const Map<int, Set<int>> houseExceptions = <int, Set<int>>{
        2: <int>{2, 5}, // Gemini, Virgo (0-based sign indices)
        4: <int>{0, 7}, // Aries, Scorpio
        7: <int>{3, 9}, // Cancer, Capricorn
        8: <int>{8, 11}, // Sagittarius, Pisces
        12: <int>{1, 6}, // Taurus, Libra
      };
      const Set<int> doshaHouses = <int>{1, 2, 4, 7, 8, 12};

      final List<MapEntry<String, PlanetPosition?>> refs =
          <MapEntry<String, PlanetPosition?>>[
        MapEntry<String, PlanetPosition?>('लग्न', lagna),
        MapEntry<String, PlanetPosition?>('चन्द्र', moon),
        MapEntry<String, PlanetPosition?>('शुक्र', venus),
      ];

      final List<String> hits = <String>[];
      final List<String> exceptions = <String>[];
      for (final MapEntry<String, PlanetPosition?> ref in refs) {
        final PlanetPosition? base = ref.value;
        if (base == null) continue;
        int gap = (mars.rashi - base.rashi) % 12;
        if (gap < 0) gap += 12;
        gap += 1;
        if (!doshaHouses.contains(gap)) continue;
        if ((houseExceptions[gap] ?? const <int>{}).contains(mars.rashi - 1)) {
          exceptions.add('${ref.key} से $gapवें · राशि-अपवाद');
        } else {
          hits.add('${ref.key} से $gapवें');
        }
      }
      if (hits.isEmpty) {
        return MangalVerdict(
          present: false,
          detail: exceptions.isEmpty ? '' : exceptions.join(' · '),
        );
      }

      final List<String> cancels = <String>[];
      final int marsIdx = mars.rashi - 1;
      if (marsIdx == 0 || marsIdx == 7) {
        cancels.add('मंगल स्वराशि में');
      } else if (marsIdx == 9) {
        cancels.add('मंगल उच्च राशि में');
      }
      if (jupiter != null) {
        int rel = (mars.rashi - jupiter.rashi) % 12;
        if (rel < 0) rel += 12;
        rel += 1;
        if (rel == 1) {
          cancels.add('गुरु-युति');
        } else if (rel == 5 || rel == 7 || rel == 9) {
          cancels.add('गुरु-दृष्टि');
        }
      }
      if (mars.rashi == moon.rashi) {
        cancels.add('चन्द्र-युति');
      }

      final String hitText = hits.join(' · ');
      if (cancels.isNotEmpty) {
        return MangalVerdict(
          present: false,
          detail: '$hitText — भंग: ${cancels.join(', ')}',
        );
      }
      return MangalVerdict(present: true, detail: hitText);
    }
}
