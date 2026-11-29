// योग — the combinations a jyotishi looks for first.
//
// Only yogas that can be decided from the D1 chart are detected here, and each
// one states the condition it matched so the reading can be checked.

import 'chart_calculator.dart';
import 'constants.dart';

class Yoga {
  const Yoga({required this.name, required this.detail, required this.isBenefic});

  final String name;
  final String detail;
  final bool isBenefic;
}

class YogaEngine {
  const YogaEngine._();

  static const Map<String, int> _ownSigns = <String, int>{
    'sun': 5, 'moon': 4, 'mars': 1, 'mercury': 3, 'jupiter': 9, 'venus': 2, 'saturn': 10,
  };

  static const Map<String, List<int>> _ownSignList = <String, List<int>>{
    'sun': <int>[5],
    'moon': <int>[4],
    'mars': <int>[1, 8],
    'mercury': <int>[3, 6],
    'jupiter': <int>[9, 12],
    'venus': <int>[2, 7],
    'saturn': <int>[10, 11],
  };

  static const Map<String, int> _exaltSign = <String, int>{
    'sun': 1, 'moon': 2, 'mars': 10, 'mercury': 6, 'jupiter': 4, 'venus': 12, 'saturn': 7,
  };

  static const Map<String, List<String>> _panchMahapurusha = <String, List<String>>{
    'mars': <String>['रुचक योग', 'मंगल'],
    'mercury': <String>['भद्र योग', 'बुध'],
    'jupiter': <String>['हंस योग', 'गुरु'],
    'venus': <String>['मालव्य योग', 'शुक्र'],
    'saturn': <String>['शश योग', 'शनि'],
  };

  static List<Yoga> detect(ChartPayload chart) {
    final List<Yoga> yogas = <Yoga>[];
    final PlanetPosition? lagna = chart.planets['lagna'];
    if (lagna == null) return yogas;

    int houseOf(String id) {
      for (final MapEntry<int, HouseDetail> h in chart.houses.entries) {
        if (h.value.planets.contains(id)) return h.key;
      }
      return 0;
    }

    // पंच महापुरुष योग — a kendra graha in its own or exaltation sign.
    for (final MapEntry<String, List<String>> e in _panchMahapurusha.entries) {
      final PlanetPosition? p = chart.planets[e.key];
      if (p == null) continue;
      final int house = houseOf(e.key);
      final bool kendra = house == 1 || house == 4 || house == 7 || house == 10;
      final bool own = _ownSignList[e.key]!.contains(p.rashi);
      final bool exalted = _exaltSign[e.key] == p.rashi;
      if (kendra && (own || exalted)) {
        yogas.add(Yoga(
          name: e.value[0],
          detail: '${e.value[1]} ${p.rashiName} राशि में ${_houseName(house)} — '
              '${exalted ? 'उच्च' : 'स्वराशि'} में केन्द्रस्थ',
          isBenefic: true,
        ));
      }
    }

    final PlanetPosition? moon = chart.planets['moon'];
    final PlanetPosition? jupiter = chart.planets['jupiter'];

    // गजकेसरी — Jupiter in a kendra from the Moon.
    if (moon != null && jupiter != null) {
      int gap = (jupiter.rashi - moon.rashi) % 12;
      if (gap < 0) gap += 12;
      if (gap % 3 == 0) {
        yogas.add(Yoga(
          name: 'गजकेसरी योग',
          detail: 'गुरु चन्द्रमा से ${gap + 1}वें भाव में — यश और बुद्धि',
          isBenefic: true,
        ));
      }
    }

    // चन्द्र-मंगल योग — wealth through enterprise.
    final PlanetPosition? mars = chart.planets['mars'];
    if (moon != null && mars != null) {
      int gap = (mars.rashi - moon.rashi) % 12;
      if (gap < 0) gap += 12;
      if (gap == 0 || gap == 6 || gap == 9) {
        yogas.add(const Yoga(
          name: 'चन्द्र-मंगल योग',
          detail: 'चन्द्र और मंगल की युति/दृष्टि — अर्थ-अर्जन में साहस',
          isBenefic: true,
        ));
      }
    }

    // बुधादित्य — Sun and Mercury together.
    final PlanetPosition? sun = chart.planets['sun'];
    final PlanetPosition? mercury = chart.planets['mercury'];
    if (sun != null && mercury != null && sun.rashi == mercury.rashi) {
      yogas.add(const Yoga(
        name: 'बुधादित्य योग',
        detail: 'सूर्य और बुध एक ही राशि में — तीव्र बुद्धि और वाणी',
        isBenefic: true,
      ));
    }

    // केमद्रुम — no graha in the 2nd/12th from the Moon.
    if (moon != null) {
      bool lonely = true;
      for (final String id in <String>['sun', 'mars', 'mercury', 'jupiter', 'venus', 'saturn']) {
        final PlanetPosition? p = chart.planets[id];
        if (p == null) continue;
        int gap = (p.rashi - moon.rashi) % 12;
        if (gap < 0) gap += 12;
        if (gap == 1 || gap == 11 || gap == 0) lonely = false;
      }
      if (lonely) {
        yogas.add(const Yoga(
          name: 'केमद्रुम योग',
          detail: 'चन्द्रमा के आगे-पीछे कोई ग्रह नहीं — मन में एकाकीपन',
          isBenefic: false,
        ));
      }
    }

    // राज योग — a kendra lord conjunct or aspecting a trikona lord.
    const List<int> kendra = <int>[1, 4, 7, 10];
    const List<int> trikona = <int>[1, 5, 9];
    final Map<int, String> lordOfHouse = <int, String>{};
    for (final MapEntry<int, HouseDetail> h in chart.houses.entries) {
      final String lord = _lordForRashi(h.value.rashi);
      if (lord.isNotEmpty) lordOfHouse[h.key] = lord;
    }
    for (final int k in kendra) {
      for (final int t in trikona) {
        if (k == t) continue;
        final String? kl = lordOfHouse[k];
        final String? tl = lordOfHouse[t];
        if (kl == null || tl == null) continue;
        final PlanetPosition? kp = chart.planets[kl];
        final PlanetPosition? tp = chart.planets[tl];
        if (kp == null || tp == null) continue;
        if (kp.rashi == tp.rashi) {
          yogas.add(Yoga(
            name: 'राज योग',
            detail: '${_houseName(k)} का स्वामी ${kp.nameHindi} और '
                '${_houseName(t)} का स्वामी ${tp.nameHindi} एक साथ',
            isBenefic: true,
          ));
          break;
        }
      }
      if (yogas.where((Yoga y) => y.name == 'राज योग').isNotEmpty) break;
    }

    // नीच भंग — debilitation cancelled by the dispositor in a kendra.
    for (final MapEntry<String, int> e in _exaltSign.entries) {
      final PlanetPosition? p = chart.planets[e.key];
      if (p == null) continue;
      final int debilSign = (e.value + 6 - 1) % 12 + 1;
      if (p.rashi == debilSign) {
        final String dispositor = _lordForRashi(p.rashi);
        final PlanetPosition? d = chart.planets[dispositor];
        if (d != null) {
          final int house = houseOf(dispositor);
          if (house == 1 || house == 4 || house == 7 || house == 10) {
            yogas.add(Yoga(
              name: 'नीच भंग',
              detail: '${p.nameHindi} नीच का, पर राशि-स्वामी ${d.nameHindi} केन्द्र में',
              isBenefic: true,
            ));
          }
        }
      }
    }

    if (yogas.isEmpty) {
      yogas.add(const Yoga(
        name: 'कोई प्रमुख योग नहीं',
        detail: 'उपरोक्त शर्तों में से कोई योग इस कुण्डली में नहीं बन रहा',
        isBenefic: true,
      ));
    }
    return yogas;
  }

  static String _lordForRashi(int rashi) {
    const List<String> lords = <String>[
      'mars', 'venus', 'mercury', 'moon', 'sun', 'mercury',
      'venus', 'mars', 'jupiter', 'saturn', 'saturn', 'jupiter',
    ];
    if (rashi < 1 || rashi > 12) return '';
    return lords[rashi - 1];
  }

  static String _houseName(int house) {
    const List<String> names = <String>[
      'प्रथम', 'द्वितीय', 'तृतीय', 'चतुर्थ', 'पंचम', 'षष्ठ',
      'सप्तम', 'अष्टम', 'नवम', 'दशम', 'एकादश', 'द्वादश',
    ];
    if (house < 1 || house > 12) return '—';
    return '${names[house - 1]} भाव';
  }

  static String rashiName(int rashi) =>
      (rashi >= 1 && rashi <= 12) ? rashiNamesHindi[rashi - 1] : '—';
}
