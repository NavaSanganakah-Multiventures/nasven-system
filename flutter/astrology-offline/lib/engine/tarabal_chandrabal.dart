// ताराबल व चन्द्रबल — the transiting Moon's daily strength.
//
// ताराबल counts from the natal Moon's nakshatra to today's Moon nakshatra
// (the nine-tara cycle), while चन्द्रबल reads today's Moon rashi from the
// natal Moon rashi. Both are day-to-day guides, so they sit beside the
// Sade Sati statuses in the Gochar screen.

import 'chart_calculator.dart';
import 'ephemeris.dart';

class TarabalResult {
  const TarabalResult({
    required this.natalNakshatra,
    required this.transitNakshatra,
    required this.taraNumber,
    required this.taraName,
    required this.auspicious,
  });

  final String natalNakshatra;
  final String transitNakshatra;
  final int taraNumber;
  final String taraName;

  /// true शुभ, false अशुभ, null मिश्र (जन्म तारा).
  final bool? auspicious;

  String get quality => auspicious == true
      ? 'शुभ'
      : (auspicious == false ? 'अशुभ' : 'मिश्र');

  String get detail =>
      'जन्म नक्षत्र $natalNakshatra से $transitNakshatra तक '
      '$taraNumberवाँ तारा ($taraName) — $quality';
}

class ChandrabalResult {
  const ChandrabalResult({
    required this.transitMoonRashi,
    required this.houseFromNatalMoon,
    required this.category,
  });

  final String transitMoonRashi;
  final int houseFromNatalMoon;

  /// बलवान, मध्यम or निर्बल.
  final String category;

  String get detail =>
      'गोचर चन्द्र $transitMoonRashi में, जन्म-चन्द्र से '
      '$houseFromNatalMoonवें भाव में — $category';
}

class TarabalChandrabalResult {
  const TarabalChandrabalResult({this.tarabal, this.chandrabal});

  final TarabalResult? tarabal;
  final ChandrabalResult? chandrabal;
}

class TarabalChandrabalEngine {
  const TarabalChandrabalEngine._();

  /// Nine taras counted inclusively from the natal nakshatra.
  static const List<String> taraNames = <String>[
    'जन्म', 'सम्पत्', 'विपत्', 'क्षेम', 'प्रत्यरि',
    'साधक', 'वध', 'मित्र', 'अति-मित्र',
  ];

  // Classical tara-chakra: 2 सम्पत्, 4 क्षेम, 6 साधक, 8 मित्र and 9 अति-मित्र
  // are शुभ; 3 विपत्, 5 प्रत्यरि and 7 वध are अशुभ. 1 जन्म is mixed.
  static const Set<int> _goodTaras = <int>{2, 4, 6, 8, 9};
  static const Set<int> _badTaras = <int>{3, 5, 7};

  // Chandra bala: the Moon is strong in the 1st, 3rd, 6th, 7th, 10th and 11th
  // from the natal Moon, weak in the 4th, 8th and 12th, and middling elsewhere.
  static const Set<int> _strongHouses = <int>{1, 3, 6, 7, 10, 11};
  static const Set<int> _weakHouses = <int>{4, 8, 12};

  /// 1..9, inclusive of the natal nakshatra itself.
  static int taraNumberFor({
    required int natalNakshatra,
    required int transitNakshatra,
  }) {
    final int diff =
        ((transitNakshatra - natalNakshatra) % 27 + 27) % 27;
    return diff % 9 + 1;
  }

  static String taraNameFor(int taraNumber) => taraNames[taraNumber - 1];

  static bool? isTaraAuspicious(int taraNumber) => _goodTaras.contains(taraNumber)
      ? true
      : (_badTaras.contains(taraNumber) ? false : null);

  /// 1..12, counted from the natal Moon rashi to the transiting Moon rashi.
  static int chandraHouseFor({
    required int natalRashi,
    required int transitRashi,
  }) =>
      ((transitRashi - natalRashi) % 12 + 12) % 12 + 1;

  static String chandraCategoryFor(int house) => _strongHouses.contains(house)
      ? 'बलवान'
      : (_weakHouses.contains(house) ? 'निर्बल' : 'मध्यम');

  static TarabalChandrabalResult calculate({
    required ChartPayload natal,
    required ChartPayload transit,
  }) {
    final PlanetPosition? natalMoon = natal.planets['moon'];
    final PlanetPosition? transitMoon = transit.planets['moon'];
    if (natalMoon == null || transitMoon == null) {
      return const TarabalChandrabalResult();
    }

    final int taraNumber = taraNumberFor(
      natalNakshatra: natalMoon.nakshatra,
      transitNakshatra: transitMoon.nakshatra,
    );
    final int house = chandraHouseFor(
      natalRashi: natalMoon.rashi,
      transitRashi: transitMoon.rashi,
    );

    return TarabalChandrabalResult(
      tarabal: TarabalResult(
        natalNakshatra: natalMoon.nakshatraName,
        transitNakshatra: transitMoon.nakshatraName,
        taraNumber: taraNumber,
        taraName: taraNameFor(taraNumber),
        auspicious: isTaraAuspicious(taraNumber),
      ),
      chandrabal: ChandrabalResult(
        transitMoonRashi: transitMoon.rashiName,
        houseFromNatalMoon: house,
        category: chandraCategoryFor(house),
      ),
    );
  }
}
