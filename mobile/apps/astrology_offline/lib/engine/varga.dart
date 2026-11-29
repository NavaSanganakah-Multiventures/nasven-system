// Divisional charts (varga kundli) — D2 to D60.
//
// Every varga is the same idea: the 30° of a rashi are split into N parts, and
// each part is mapped to a rashi by a rule that depends on the rashi's nature
// (chara / sthira / dwiswabhava), its odd/even number, or its element.
// The rules below follow Parashara; each is stated next to its code so a
// jyotishi can check it against the book.

import 'chart_calculator.dart';
import 'constants.dart';
import 'ephemeris.dart';

class VargaInfo {
  const VargaInfo(this.divisions, this.nameHindi);

  final int divisions;
  final String nameHindi;
}

const List<VargaInfo> vargaList = <VargaInfo>[
  VargaInfo(1, 'राशि (D1)'),
  VargaInfo(2, 'होरा (D2)'),
  VargaInfo(3, 'द्रेक्काण (D3)'),
  VargaInfo(4, 'चतुर्थांश (D4)'),
  VargaInfo(7, 'सप्तांश (D7)'),
  VargaInfo(9, 'नवांश (D9)'),
  VargaInfo(10, 'दशांश (D10)'),
  VargaInfo(12, 'द्वादशांश (D12)'),
  VargaInfo(16, 'षोडशांश (D16)'),
  VargaInfo(20, 'विंशांश (D20)'),
  VargaInfo(24, 'चतुर्विंशांश (D24)'),
  VargaInfo(27, 'सप्तविंशांश (D27)'),
  VargaInfo(30, 'त्रिंशांश (D30)'),
  VargaInfo(40, 'खवेदांश (D40)'),
  VargaInfo(45, 'अक्षवेदांश (D45)'),
  VargaInfo(60, 'षष्ट्यंश (D60)'),
];

class VargaEngine {
  const VargaEngine._();

  /// Rashi (0-based) of [nirayanaLon] inside the varga of [divisions] parts.
  static int vargaRashi(double nirayanaLon, int divisions) {
    final double norm = ((nirayanaLon % 360) + 360) % 360;
    final int sign = (norm / degPerRashi).floor(); // 0..11
    final double deg = norm - sign * degPerRashi; // 0..30
    final int part = (deg / (degPerRashi / divisions)).floor().clamp(0, divisions - 1);
    final bool odd = sign.isEven; // 0-based even index = odd rashi (मेष, मिथुन…)

    // chara (movable) = 0, sthira (fixed) = 1, dwiswabhava (dual) = 2
    final int nature = sign % 3;
    final int element = sign % 4; // 0 अग्नि, 1 पृथ्वी, 2 वायु, 3 जल

    switch (divisions) {
      case 1:
        return sign;
      case 2: // होरा: first half → Leo (Sun) in odd, Cancer (Moon) in even
        if (odd) return deg < 15 ? 4 : 3;
        return deg < 15 ? 3 : 4;
      case 3: // द्रेक्काण: same, 5th, 9th
        return (sign + part * 4) % 12;
      case 4: // चतुर्थांश: same, 4th, 7th, 10th
        return (sign + part * 3) % 12;
      case 7: // सप्तांश: odd from same, even from 7th
        return (sign + (odd ? 0 : 6) + part) % 12;
      case 9: // नवांश: chara from same, sthira from 9th, dual from 5th
        final int start = nature == 0 ? sign : (nature == 1 ? sign + 8 : sign + 4);
        return (start + part) % 12;
      case 10: // दशांश: odd from same, even from 9th
        return (sign + (odd ? 0 : 8) + part) % 12;
      case 12: // द्वादशांश: from the same rashi
        return (sign + part) % 12;
      case 16: // षोडशांश: chara from Aries, sthira from Leo, dual from Sagittarius
        final int start = nature == 0 ? 0 : (nature == 1 ? 4 : 8);
        return (start + part) % 12;
      case 20: // विंशांश: chara from Aries, sthira from Sagittarius, dual from Leo
        final int start = nature == 0 ? 0 : (nature == 1 ? 8 : 4);
        return (start + part) % 12;
      case 24: // चतुर्विंशांश: odd from Leo, even from Cancer
        return ((odd ? 4 : 3) + part) % 12;
      case 27: // सप्तविंशांश: अग्नि→Aries, पृथ्वी→Cancer, वायु→Libra, जल→Capricorn
        const List<int> starts = <int>[0, 3, 6, 9];
        return (starts[element] + part) % 12;
      case 30: // त्रिंशांश: unequal parts, different lords in odd and even
        if (odd) {
          if (deg < 5) return 0; // मंगल — मेष
          if (deg < 10) return 10; // शनि — कुम्भ
          if (deg < 18) return 8; // गुरु — धनु
          if (deg < 25) return 2; // बुध — मिथुन
          return 6; // शुक्र — तुला
        }
        if (deg < 5) return 1; // शुक्र — वृष
        if (deg < 12) return 5; // बुध — कन्या
        if (deg < 20) return 11; // गुरु — मीन
        if (deg < 25) return 9; // शनि — मकर
        return 7; // मंगल — वृश्चिक
      case 40: // खवेदांश: odd from Aries, even from Libra
        return ((odd ? 0 : 6) + part) % 12;
      case 45: // अक्षवेदांश: chara→Aries, sthira→Leo, dual→Sagittarius
        final int start = nature == 0 ? 0 : (nature == 1 ? 4 : 8);
        return (start + part) % 12;
      case 60: // षष्ट्यंश: 0°30' each, counted from the same rashi
        return (sign + part) % 12;
      default:
        return sign;
    }
  }

  /// Builds a full chart for [divisions] from the D1 [base] chart.
  ///
  /// Each body keeps its degree inside the sign, so the varga chart can be
  /// drawn by the same North-Indian painter as the rashi chart.
  static ChartPayload buildChart(ChartPayload base, int divisions) {
    if (divisions <= 1) return base;

    PlanetPosition convert(PlanetPosition p) {
      final int sign = vargaRashi(p.nirayanaLon, divisions);
      final double lon = sign * degPerRashi + p.degreeInRashi;
      return PlanetPosition.fromLongitude(
        id: p.id,
        nameHindi: p.nameHindi,
        nirayanaLon: lon,
        shar: p.shar,
        sharDisha: p.sharDisha,
        gati: p.gati,
        gatiType: p.gatiType,
        gatiLabel: p.gatiLabel,
        sharGati: p.sharGati,
        sharGatiDisha: p.sharGatiDisha,
      );
    }

    final PlanetPosition lagna = convert(base.planets['lagna']!);
    final Map<String, PlanetPosition> planets = <String, PlanetPosition>{};
    for (final MapEntry<String, PlanetPosition> e in base.planets.entries) {
      if (e.key == 'lagna') continue;
      planets[e.key] = convert(e.value);
    }

    return ChartCalculator.buildD1FromPositions(
      lagna: lagna,
      planets: planets,
      utcTime: DateTime.parse(base.computedAt),
    );
  }
}
