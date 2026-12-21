// Basic kundli attributes derived from rashi/nakshatra (offline).
// NASVEN Jyotish Offline.

import 'constants.dart';
import 'ephemeris.dart';

class NakshatraProfile {
  const NakshatraProfile({
    required this.nakshatra,
    required this.nakshatraName,
    required this.pada,
    required this.lord,
    required this.gana,
    required this.yoni,
    required this.nadi,
    required this.varna,
    required this.vashya,
  });

  final int nakshatra;
  final String nakshatraName;
  final int pada;
  final String lord;
  final String gana; // देव/मनुष्य/राक्षस
  final String yoni;
  final String nadi; // आदि/मध्य/अन्त्य
  final String varna; // from moon rashi
  final String vashya; // from moon rashi
}

class KundliBasicEngine {
  const KundliBasicEngine._();

  static const List<String> _gana = <String>[
    'देव', 'मनुष्य', 'राक्षस', 'मनुष्य', 'देव', 'राक्षस', 'देव', 'देव', 'राक्षस',
    'राक्षस', 'मनुष्य', 'देव', 'राक्षस', 'देव', 'राक्षस', 'राक्षस', 'देव', 'राक्षस',
    'राक्षस', 'मनुष्य', 'मनुष्य', 'राक्षस', 'राक्षस', 'राक्षस', 'मनुष्य', 'मनुष्य', 'देव',
  ];

  static const List<String> _yoni = <String>[
    'अश्व', 'गज', 'मेष', 'सर्प', 'सर्प', 'श्वान', 'मार्जार', 'मेष', 'मार्जार',
    'मूषक', 'मूषक', 'गौ', 'महिष', 'व्याघ्र', 'महिष', 'मृग', 'मृग', 'श्वान',
    'वानर', 'नकुल', 'वानर', 'सिंह', 'अश्व', 'सिंह', 'गौ', 'गज', 'गज',
  ];

  static const List<String> _nadi = <String>[
    'आदि', 'मध्य', 'अन्त्य', 'अन्त्य', 'मध्य', 'आदि', 'आदि', 'मध्य', 'अन्त्य',
    'अन्त्य', 'मध्य', 'आदि', 'आदि', 'मध्य', 'अन्त्य', 'अन्त्य', 'मध्य', 'आदि',
    'आदि', 'मध्य', 'अन्त्य', 'अन्त्य', 'मध्य', 'आदि', 'आदि', 'मध्य', 'अन्त्य',
  ];

  // Varna by rashi (1..12): Mesha-Leo-Sag=Kshatriya, Taurus-Virgo-Cap=Vaishya, Gemini-Libra-Aqu=Shudra, Cancer-Scorp-Pisces=Brahmin
  static const List<String> _varnaByRashi = <String>[
    'क्षत्रिय', 'वैश्य', 'शूद्र', 'ब्राह्मण', 'क्षत्रिय', 'वैश्य',
    'शूद्र', 'ब्राह्मण', 'क्षत्रिय', 'वैश्य', 'शूद्र', 'ब्राह्मण',
  ];

  // Vashya by rashi
  static const List<String> _vashyaByRashi = <String>[
    'चतुष्पद', 'चतुष्पद', 'द्विपद', 'जलचर', 'वनचर', 'द्विपद',
    'द्विपद', 'कीट', 'द्विपद/चतुष्पद', 'जलचर/चतुष्पद', 'द्विपद', 'जलचर',
  ];

  static NakshatraProfile fromMoon(PlanetPosition moon) {
    final int idx = (moon.nakshatra - 1).clamp(0, 26);
    final int rashiIdx = (moon.rashi - 1).clamp(0, 11);
    return NakshatraProfile(
      nakshatra: moon.nakshatra,
      nakshatraName: moon.nakshatraName,
      pada: moon.pada,
      lord: moon.nakshatraLord,
      gana: _gana[idx],
      yoni: _yoni[idx],
      nadi: _nadi[idx],
      varna: _varnaByRashi[rashiIdx],
      vashya: _vashyaByRashi[rashiIdx],
    );
  }

  static String rashiName(int rashi) {
    final int i = (rashi - 1).clamp(0, 11);
    return rashiNamesHindi[i];
  }

  static String rashiLordName(int rashi) {
    final int i = (rashi - 1).clamp(0, 11);
    return rashiLordsHindi[i];
  }
}
