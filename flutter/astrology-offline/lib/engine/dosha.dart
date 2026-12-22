// Dosha / basic kundli info helpers.
// NASVEN Jyotish Offline. 100% offline pure Dart.

import 'ephemeris.dart';

class MangalDoshaResult {
  const MangalDoshaResult({
    required this.isDosha,
    required this.fromLagna,
    required this.fromMoon,
    required this.lagnaHouse,
    required this.moonHouse,
  });

  final bool isDosha;
  final bool fromLagna;
  final bool fromMoon;
  final int? lagnaHouse; // 1..12 from lagna
  final int? moonHouse; // 1..12 from moon
}

class KaalSarpResult {
  const KaalSarpResult({
    required this.isPossible,
    required this.note,
  });

  final bool isPossible;
  final String note;
}

class GandmoolResult {
  const GandmoolResult({
    required this.isGandmool,
    required this.nakshatraName,
    required this.pada,
    required this.note,
  });

  final bool isGandmool;
  final String nakshatraName;
  final int pada;
  final String note;
}

class PayaResult {
  const PayaResult({
    required this.name,
    required this.nakshatraName,
    required this.note,
  });

  final String name;
  final String nakshatraName;
  final String note;
}

class DoshaEngine {
  const DoshaEngine._();

  static const List<int> _mangalHouses = <int>[1, 2, 4, 7, 8, 12];
  static const Set<int> _gandmoolNakshatras = <int>{1, 9, 10, 18, 19, 27};

  /// House number (1..12) of [planetRashi] counted from [referenceRashi].
  static int houseFrom(int referenceRashi, int planetRashi) {
    final int h = ((planetRashi - referenceRashi) % 12) + 1;
    return h <= 0 ? h + 12 : h;
  }

  static MangalDoshaResult mangalDosha({
    required int lagnaRashi,
    required int moonRashi,
    required Map<String, PlanetPosition> planets,
  }) {
    final PlanetPosition? mars = planets['mars'];
    if (mars == null) {
      return const MangalDoshaResult(
        isDosha: false,
        fromLagna: false,
        fromMoon: false,
        lagnaHouse: null,
        moonHouse: null,
      );
    }
    final int fromLagnaHouse = houseFrom(lagnaRashi, mars.rashi);
    final int fromMoonHouse = houseFrom(moonRashi, mars.rashi);
    final bool fromLagna = _mangalHouses.contains(fromLagnaHouse);
    final bool fromMoon = _mangalHouses.contains(fromMoonHouse);
    return MangalDoshaResult(
      isDosha: fromLagna || fromMoon,
      fromLagna: fromLagna,
      fromMoon: fromMoon,
      lagnaHouse: fromLagnaHouse,
      moonHouse: fromMoonHouse,
    );
  }

  /// Basic Kaal Sarp check: all 7 planets are on one side of Rahu-Ketu axis.
  static KaalSarpResult kaalSarp({
    required Map<String, PlanetPosition> planets,
  }) {
    final PlanetPosition? rahu = planets['rahu'];
    final PlanetPosition? ketu = planets['ketu'];
    if (rahu == null || ketu == null) {
      return const KaalSarpResult(
          isPossible: false, note: 'राहु/केतु उपलब्ध नहीं।');
    }
    const List<String> main = <String>[
      'sun',
      'moon',
      'mars',
      'mercury',
      'jupiter',
      'venus',
      'saturn'
    ];
    final double r = rahu.nirayanaLon % 360;
    final double k = ketu.nirayanaLon % 360;
    bool allForward = true;
    bool allBackward = true;
    for (final String name in main) {
      final PlanetPosition? p = planets[name];
      if (p == null) {
        return const KaalSarpResult(
            isPossible: false, note: 'ग्रह स्थिति अधूरी है।');
      }
      final double x = p.nirayanaLon % 360;
      final bool inForward = _isBetweenArc(x, r, k); // rahu -> ketu forward
      final bool inBackward = _isBetweenArc(x, k, r); // ketu -> rahu forward
      allForward = allForward && inForward;
      allBackward = allBackward && inBackward;
    }
    if (allForward || allBackward) {
      return const KaalSarpResult(
        isPossible: true,
        note:
            'सभी मुख्य ग्रह राहु-केतु अक्ष के एक ओर हैं (मूल नियम)। अंतिम निर्णय विद्वान से लें।',
      );
    }
    return const KaalSarpResult(
      isPossible: false,
      note:
          'सभी मुख्य ग्रह राहु-केतु अक्ष के एक ओर नहीं हैं (मूल नियम के अनुसार काल सर्प नहीं बनता)।',
    );
  }

  static bool _isBetweenArc(double x, double start, double end) {
    // arc from start forward to end
    final double s = start % 360;
    final double e = end % 360;
    final double v = x % 360;
    if (s == e) return true;
    if (s < e) return v > s && v < e;
    return v > s || v < e;
  }

  static GandmoolResult gandmool(PlanetPosition moon) {
    final bool isGm = _gandmoolNakshatras.contains(moon.nakshatra);
    final String note = isGm
        ? 'चन्द्र नक्षत्र ${moon.nakshatraName} गांडमूल श्रेणी में आता है (चरण ${moon.pada})। शांति/विचार हेतु विद्वान से परामर्श करें।'
        : 'चन्द्र नक्षत्र ${moon.nakshatraName} गांडमूल श्रेणी में नहीं है।';
    return GandmoolResult(
      isGandmool: isGm,
      nakshatraName: moon.nakshatraName,
      pada: moon.pada,
      note: note,
    );
  }

  /// Nakshatra Paya (common traditional mapping).
  static PayaResult paya(PlanetPosition moon) {
    const Map<String, String> byNakshatra = <String, String>{
      'अश्विनी': 'स्वर्ण',
      'आर्द्रा': 'स्वर्ण',
      'पुनर्वसु': 'स्वर्ण',
      'पुष्य': 'स्वर्ण',
      'अश्लेषा': 'स्वर्ण',
      'मघा': 'स्वर्ण',
      'पूर्वाफाल्गुनी': 'स्वर्ण',
      'भरणी': 'रजत',
      'मृगशिरा': 'रजत',
      'पूर्वाषाढ़ा': 'रजत',
      'उत्तराषाढ़ा': 'रजत',
      'श्रवण': 'रजत',
      'शतभिषा': 'रजत',
      'कृत्तिका': 'ताम्र',
      'रोहिणी': 'ताम्र',
      'हस्त': 'ताम्र',
      'स्वाति': 'ताम्र',
      'विशाखा': 'ताम्र',
      'उत्तराफाल्गुनी': 'ताम्र',
      'ज्येष्ठा': 'लौह',
      'मूल': 'लौह',
      'अनुराधा': 'लौह',
      'चित्रा': 'लौह',
      'धनिष्ठा': 'लौह',
      'पूर्वाभाद्रपद': 'लौह',
      'उत्तराभाद्रपद': 'लौह',
      'रेवती': 'लौह',
    };
    final String name = byNakshatra[moon.nakshatraName] ?? '—';
    final String note = name == '—'
        ? 'नक्षत्र के अनुसार पाया उपलब्ध नहीं।'
        : '${moon.nakshatraName} नक्षत्र का पाया: $name।';
    return PayaResult(
        name: name, nakshatraName: moon.nakshatraName, note: note);
  }
}
