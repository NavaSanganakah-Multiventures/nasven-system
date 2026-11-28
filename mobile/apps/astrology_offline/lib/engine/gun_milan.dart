// अष्टकूट गुण मिलान — the 36-point match between two charts.
//
// Every koota states the rule it applied, so a jyotishi can argue with the
// number instead of trusting a black box. All eight use only the Moon's rashi
// and nakshatra, exactly as the classical method does.

import 'constants.dart';
import 'ephemeris.dart';

class KootaScore {
  const KootaScore({
    required this.name,
    required this.got,
    required this.max,
    required this.detail,
  });

  final String name;
  final int got;
  final int max;
  final String detail;
}

class GunMilanResult {
  const GunMilanResult({
    required this.kootas,
    required this.total,
    required this.maxTotal,
    required this.verdict,
    required this.mangalDoshaBoy,
    required this.mangalDoshaGirl,
  });

  final List<KootaScore> kootas;
  final int total;
  final int maxTotal;
  final String verdict;
  final bool mangalDoshaBoy;
  final bool mangalDoshaGirl;
}

class GunMilanEngine {
  const GunMilanEngine._();

  static const List<String> _varnaName = <String>['ब्राह्मण', 'क्षत्रिय', 'वैश्य', 'शूद्र'];

  // Moon-sign based groups.
  static const List<int> _varnaByRashi = <int>[
    1, 0, 2, 3, 1, 2, 3, 1, 0, 2, 3, 0, // मेष..मीन → 0 ब्राह्मण,1 क्षत्रिय,2 वैश्य,3 शूद्र
  ];

  static const List<int> _vashyaGroup = <int>[
    0, 0, 1, 2, 3, 1, 1, 4, 1, 0, 1, 2,
  ]; // 0 चतुष्पद, 1 मनुष्य, 2 जलचर, 3 वनचर, 4 कीट

  static const List<String> _vashyaName = <String>['चतुष्पद', 'मनुष्य', 'जलचर', 'वनचर', 'कीट'];

  // 14 yonis, assigned to the 27 nakshatras.
  static const List<int> _yoniOfNakshatra = <int>[
    0, 1, 2, 3, 4, 5, 6, 7, 7, 8, 8, 9, 10, 11,
    11, 1, 2, 3, 4, 5, 6, 12, 12, 13, 13, 9, 10,
  ];

  static const List<String> _yoniName = <String>[
    'अश्व', 'गज', 'मेष', 'सर्प', 'सिंह', 'श्वान', 'मार्जार',
    'मूषक', 'गौ', 'बफ़ैला', 'व्याघ्र', 'मृग', 'वानर', 'नेवला',
  ];

  // Yoni compatibility: 14x14, 4 = best … 0 = enemy. Symmetric.
  static const List<List<int>> _yoniMatrix = <List<int>>[
    <int>[4, 2, 2, 2, 2, 2, 2, 2, 1, 1, 1, 1, 1, 1],
    <int>[2, 4, 3, 3, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2],
    <int>[2, 3, 4, 3, 2, 2, 2, 2, 3, 2, 2, 2, 2, 2],
    <int>[2, 3, 3, 4, 2, 2, 2, 1, 2, 2, 2, 2, 2, 1],
    <int>[2, 2, 2, 2, 4, 2, 2, 2, 2, 2, 2, 2, 2, 2],
    <int>[2, 2, 2, 2, 2, 4, 2, 2, 2, 2, 2, 2, 1, 2],
    <int>[2, 2, 2, 2, 2, 2, 4, 1, 2, 2, 2, 2, 2, 2],
    <int>[2, 2, 2, 1, 2, 2, 1, 4, 2, 2, 2, 2, 2, 2],
    <int>[1, 2, 3, 2, 2, 2, 2, 2, 4, 3, 3, 2, 2, 2],
    <int>[1, 2, 2, 2, 2, 2, 2, 2, 3, 4, 3, 2, 2, 2],
    <int>[1, 2, 2, 2, 2, 2, 2, 2, 3, 3, 4, 2, 2, 2],
    <int>[1, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 4, 2, 2],
    <int>[1, 2, 2, 2, 2, 1, 2, 2, 2, 2, 2, 2, 4, 3],
    <int>[1, 2, 2, 1, 2, 2, 2, 2, 2, 2, 2, 2, 3, 4],
  ];

  // Gana: 0 देव, 1 मनुष्य, 2 राक्षस, per nakshatra.
  static const List<int> _ganaOfNakshatra = <int>[
    0, 1, 2, 1, 0, 2, 0, 0, 2, 2, 1, 1, 0, 2,
    2, 0, 2, 2, 1, 2, 0, 1, 0, 2, 1, 0, 0,
  ];
  static const List<String> _ganaName = <String>['देव', 'मनुष्य', 'राक्षस'];

  // Nadi: 0 आदि, 1 मध्य, 2 अन्त्य, per nakshatra.
  static const List<int> _nadiOfNakshatra = <int>[
    0, 1, 2, 2, 1, 0, 0, 1, 2, 2, 1, 0, 2, 1,
    0, 0, 1, 2, 2, 1, 0, 0, 1, 2, 2, 1, 0,
  ];
  static const List<String> _nadiName = <String>['आदि', 'मध्य', 'अन्त्य'];

  static const List<String> _nakshatraNamesEn = <String>[
    'Ashwini', 'Bharani', 'Krittika', 'Rohini', 'Mrigashira', 'Ardra', 'Punarvasu',
    'Pushya', 'Ashlesha', 'Magha', 'Purva Phalguni', 'Uttara Phalguni', 'Hasta',
    'Chitra', 'Swati', 'Vishakha', 'Anuradha', 'Jyeshtha', 'Mula', 'Purva Ashadha',
    'Uttara Ashadha', 'Shravana', 'Dhanishta', 'Shatabhisha', 'Purva Bhadrapada',
    'Uttara Bhadrapada', 'Revati',
  ];

  static GunMilanResult calculate({
    required PlanetPosition boyMoon,
    required PlanetPosition girlMoon,
    required PlanetPosition boyMars,
    required PlanetPosition girlMars,
  }) {
    final List<KootaScore> kootas = <KootaScore>[];

    // 1. वर्ण (1)
    final int boyVarna = _varnaByRashi[boyMoon.rashi - 1];
    final int girlVarna = _varnaByRashi[girlMoon.rashi - 1];
    kootas.add(KootaScore(
      name: 'वर्ण',
      got: boyVarna <= girlVarna ? 1 : 0,
      max: 1,
      detail: 'वर: ${_varnaName[boyVarna]} · वधू: ${_varnaName[girlVarna]}',
    ));

    // 2. वश्य (2)
    final int boyVashya = _vashyaGroup[boyMoon.rashi - 1];
    final int girlVashya = _vashyaGroup[girlMoon.rashi - 1];
    final int vashyaScore = boyVashya == girlVashya ? 2 : (boyVashya == 1 || girlVashya == 1 ? 1 : 0);
    kootas.add(KootaScore(
      name: 'वश्य',
      got: vashyaScore,
      max: 2,
      detail: 'वर: ${_vashyaName[boyVashya]} · वधू: ${_vashyaName[girlVashya]}',
    ));

    // 3. तारा (3)
    int taraScore = 0;
    final List<String> taraDetail = <String>[];
    for (final List<int> pair in <List<int>>[
      <int>[girlMoon.nakshatra, boyMoon.nakshatra],
      <int>[boyMoon.nakshatra, girlMoon.nakshatra],
    ]) {
      int count = (pair[1] - pair[0]) % 27;
      if (count < 0) count += 27;
      final int rem = (count + 1) % 9;
      final bool good = rem != 3 && rem != 5 && rem != 7;
      if (good) taraScore += 1;
      taraDetail.add(good ? 'शुभ' : 'अशुभ');
    }
    kootas.add(KootaScore(
      name: 'तारा',
      got: taraScore + (taraScore == 2 ? 1 : 0),
      max: 3,
      detail: 'वधू→वर ${taraDetail[0]} · वर→वधू ${taraDetail[1]}',
    ));

    // 4. योनि (4)
    final int boyYoni = _yoniOfNakshatra[boyMoon.nakshatra - 1];
    final int girlYoni = _yoniOfNakshatra[girlMoon.nakshatra - 1];
    final int yoniScore = _yoniMatrix[boyYoni][girlYoni];
    kootas.add(KootaScore(
      name: 'योनि',
      got: yoniScore,
      max: 4,
      detail: 'वर: ${_yoniName[boyYoni]} · वधू: ${_yoniName[girlYoni]}',
    ));

    // 5. ग्रह मैत्री (5)
    final String boyLord = rashiLordsHindi[boyMoon.rashi - 1];
    final String girlLord = rashiLordsHindi[girlMoon.rashi - 1];
    final int maitri = boyLord == girlLord
        ? 5
        : (_friendly(boyLord, girlLord) && _friendly(girlLord, boyLord)
            ? 5
            : (_friendly(boyLord, girlLord) || _friendly(girlLord, boyLord) ? 4 : 3));
    kootas.add(KootaScore(
      name: 'ग्रह मैत्री',
      got: maitri,
      max: 5,
      detail: 'वर राशि स्वामी: $boyLord · वधू राशि स्वामी: $girlLord',
    ));

    // 6. गण (6)
    final int boyGana = _ganaOfNakshatra[boyMoon.nakshatra - 1];
    final int girlGana = _ganaOfNakshatra[girlMoon.nakshatra - 1];
    final int ganaScore = boyGana == girlGana
        ? 6
        : ((boyGana == 0 && girlGana == 1) || (boyGana == 1 && girlGana == 0) ? 5 : 0);
    kootas.add(KootaScore(
      name: 'गण',
      got: ganaScore,
      max: 6,
      detail: 'वर: ${_ganaName[boyGana]} · वधू: ${_ganaName[girlGana]}',
    ));

    // 7. भकूट (7)
    int gap = (boyMoon.rashi - girlMoon.rashi) % 12;
    if (gap < 0) gap += 12;
    gap += 1;
    final bool bhakootDosha = gap == 6 || gap == 8 || gap == 5 || gap == 9 || gap == 2 || gap == 12;
    kootas.add(KootaScore(
      name: 'भकूट',
      got: bhakootDosha ? 0 : 7,
      max: 7,
      detail: bhakootDosha
          ? 'राशि दूरी $gap — भकूट दोष'
          : 'राशि दूरी $gap — दोष नहीं',
    ));

    // 8. नाड़ी (8)
    final int boyNadi = _nadiOfNakshatra[boyMoon.nakshatra - 1];
    final int girlNadi = _nadiOfNakshatra[girlMoon.nakshatra - 1];
    kootas.add(KootaScore(
      name: 'नाड़ी',
      got: boyNadi == girlNadi ? 0 : 8,
      max: 8,
      detail: boyNadi == girlNadi
          ? 'दोनों ${_nadiName[boyNadi]} नाड़ी — नाड़ी दोष'
          : 'वर: ${_nadiName[boyNadi]} · वधू: ${_nadiName[girlNadi]}',
    ));

    final int total = kootas.fold(0, (int a, KootaScore k) => a + k.got);
    final String verdict = total >= 28
        ? 'उत्तम मिलान'
        : (total >= 18 ? 'शुभ मिलान' : (total >= 12 ? 'सामान्य — विचार करें' : 'कम मिलान'));

    return GunMilanResult(
      kootas: kootas,
      total: total,
      maxTotal: 36,
      verdict: verdict,
      mangalDoshaBoy: _mangalDosha(boyMoon, boyMars),
      mangalDoshaGirl: _mangalDosha(girlMoon, girlMars),
    );
  }

  /// Mars in 1, 2, 4, 7, 8 or 12 from the Moon (or the lagna) is मंगल दोष.
  static bool _mangalDosha(PlanetPosition moon, PlanetPosition mars) {
    int gap = (mars.rashi - moon.rashi) % 12;
    if (gap < 0) gap += 12;
    gap += 1;
    return gap == 1 || gap == 2 || gap == 4 || gap == 7 || gap == 8 || gap == 12;
  }

  static const Map<String, List<String>> _friends = <String, List<String>>{
    'सूर्य': <String>['चन्द्र', 'मंगल', 'गुरु'],
    'चन्द्र': <String>['सूर्य', 'बुध'],
    'मंगल': <String>['सूर्य', 'चन्द्र', 'गुरु'],
    'बुध': <String>['सूर्य', 'शुक्र'],
    'गुरु': <String>['सूर्य', 'चन्द्र', 'मंगल'],
    'शुक्र': <String>['बुध', 'शनि'],
    'शनि': <String>['बुध', 'शुक्र'],
  };

  static bool _friendly(String a, String b) => (_friends[a] ?? const <String>[]).contains(b);

  static String nakshatraNameEn(int nakshatra) =>
      (nakshatra >= 1 && nakshatra <= 27) ? _nakshatraNamesEn[nakshatra - 1] : '—';

  static String nakshatraHindi(int nakshatra) =>
      (nakshatra >= 1 && nakshatra <= 27) ? nakshatraNamesHindi[nakshatra - 1] : '—';
}
