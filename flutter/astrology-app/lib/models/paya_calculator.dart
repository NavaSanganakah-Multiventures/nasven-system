/// Pure helpers behind the online Paya/Rashi details page.
///
/// The paya table, gandmool set, mangal houses and kaal-sarp arc rule mirror
/// the offline app (`flutter/astrology-offline/lib/engine/dosha.dart`) and
/// the rashi lords mirror the backend constants
/// (`backend/.../astrology/engine/constants.ts`), so the online page and
/// the offline app agree number-for-number for the same birth moment.
class PayaRashiCalculator {
  PayaRashiCalculator._();

  /// Degrees per nakshatra (360 / 27).
  static const double nakshatraSpan = 360 / 27;

  static const Set<int> _gandmoolNakshatras = <int>{1, 9, 10, 18, 19, 27};
  static const List<int> _mangalHouses = <int>[1, 2, 4, 7, 8, 12];

  /// Rashi lords for rashi 1..12 (Mesha..Meena), backend order.
  static const List<String> _rashiLords = <String>[
    'मंगल', 'शुक्र', 'बुध', 'चंद्र', 'सूर्य', 'बुध',
    'शुक्र', 'मंगल', 'गुरु', 'शनि', 'शनि', 'गुरु',
  ];

  /// Nakshatra paya by nakshatra number 1..27 (offline table, verbatim).
  static const List<String> _payaByNakshatra = <String>[
    'स्वर्ण', 'रजत', 'ताम्र', 'ताम्र', 'रजत', 'स्वर्ण',
    'स्वर्ण', 'स्वर्ण', 'स्वर्ण', 'स्वर्ण', 'स्वर्ण', 'ताम्र',
    'ताम्र', 'लौह', 'ताम्र', 'ताम्र', 'लौह', 'लौह',
    'लौह', 'रजत', 'रजत', 'रजत', 'लौह', 'रजत',
    'लौह', 'लौह', 'लौह',
  ];

  /// Pada (charan) 1..4 of the nakshatra containing [nirayanaLon] degrees.
  static int padaFromLongitude(double nirayanaLon) {
    final double lon = nirayanaLon % 360;
    // 108 padas around the circle. The epsilon guards exact-boundary
    // floats: 170 deg is mathematically pada index 51 (start of pada 4
    // in Chitra) but divides to 50.999... in binary floating point.
    final double total = lon / (360 / 108) + 1e-9;
    return (total.floor() % 4) + 1;
  }

  /// Paya name for a nakshatra number (1..27); '—' outside that range.
  static String payaForNakshatra(int nakshatra) {
    if (nakshatra < 1 || nakshatra > 27) return '—';
    return _payaByNakshatra[nakshatra - 1];
  }

  static bool isGandmool(int nakshatra) =>
      _gandmoolNakshatras.contains(nakshatra);

  /// Lord of rashi 1..12; '—' outside that range.
  static String rashiLordHindi(int rashi) {
    if (rashi < 1 || rashi > 12) return '—';
    return _rashiLords[rashi - 1];
  }

  /// House number (1..12) of [planetRashi] counted from [referenceRashi].
  static int houseFrom(int referenceRashi, int planetRashi) {
    return ((planetRashi - referenceRashi) % 12) + 1;
  }

  /// Mangal dosha from lagna and from moon; null when any rashi is missing
  /// (unknown is never reported as a negative finding).
  static MangalInfo? mangal({
    required int? lagnaRashi,
    required int? moonRashi,
    required int? marsRashi,
  }) {
    if (lagnaRashi == null || moonRashi == null || marsRashi == null) {
      return null;
    }
    final int fromLagnaHouse = houseFrom(lagnaRashi, marsRashi);
    final int fromMoonHouse = houseFrom(moonRashi, marsRashi);
    final bool fromLagna = _mangalHouses.contains(fromLagnaHouse);
    final bool fromMoon = _mangalHouses.contains(fromMoonHouse);
    return MangalInfo(
      isDosha: fromLagna || fromMoon,
      fromLagna: fromLagna,
      fromMoon: fromMoon,
      lagnaHouse: fromLagnaHouse,
      moonHouse: fromMoonHouse,
    );
  }

  /// Basic kaal sarp check from nirayana longitudes keyed by lowercase
  /// planet name ('sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus',
  /// 'saturn', 'rahu', 'ketu'), as returned by POST /astrology/astro.
  static KaalSarpInfo kaalSarp(Map<String, double> longitudes) {
    final double? r = longitudes['rahu'];
    final double? k = longitudes['ketu'];
    if (r == null || k == null) {
      return const KaalSarpInfo(isPossible: false, isDataComplete: false);
    }
    const List<String> main = <String>[
      'sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn',
    ];
    bool allForward = true;
    bool allBackward = true;
    for (final String name in main) {
      final double? x = longitudes[name];
      if (x == null) {
        return const KaalSarpInfo(isPossible: false, isDataComplete: false);
      }
      allForward = allForward && _isBetweenArc(x, r, k);
      allBackward = allBackward && _isBetweenArc(x, k, r);
    }
    return KaalSarpInfo(
      isPossible: allForward || allBackward,
      isDataComplete: true,
    );
  }

  static bool _isBetweenArc(double x, double start, double end) {
    final double s = start % 360;
    final double e = end % 360;
    final double v = x % 360;
    if (s == e) return true;
    if (s < e) return v > s && v < e;
    return v > s || v < e;
  }
}

class MangalInfo {
  const MangalInfo({
    required this.isDosha,
    required this.fromLagna,
    required this.fromMoon,
    required this.lagnaHouse,
    required this.moonHouse,
  });

  final bool isDosha;
  final bool fromLagna;
  final bool fromMoon;
  final int lagnaHouse;
  final int moonHouse;
}

class KaalSarpInfo {
  const KaalSarpInfo({
    required this.isPossible,
    required this.isDataComplete,
  });

  final bool isPossible;
  final bool isDataComplete;
}
