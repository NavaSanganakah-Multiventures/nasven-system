// जैमिनी कारक — the eight significators, ranked by longitude inside the rashi.
//
// The graha with the highest degree in its sign is आत्मकारक, the next is
// अमात्यकारक, and so on down to दारकारक. Rahu counts backwards (30° − degree),
// which is why it can become a karaka even though it has no rashi lordship.

import 'ephemeris.dart';
import 'chart_calculator.dart';
import 'constants.dart';

class Karaka {
  const Karaka({required this.shortName, required this.nameHindi, required this.grahaId, required this.grahaHindi, required this.degrees, required this.meaning});

  final String shortName;
  final String nameHindi;
  final String grahaId;
  final String grahaHindi;
  final double degrees;
  final String meaning;
}

const List<List<String>> _karakaOrder = <List<String>>[
  <String>['AK', 'आत्मकारक', 'आत्मा, स्वयं और जीवन का लक्ष्य'],
  <String>['AmK', 'अमात्यकारक', 'करियर, आजीविका और सलाहकार'],
  <String>['BK', 'भ्रातृकारक', 'भाई-बहन, गुरु और साहस'],
  <String>['MK', 'मातृकारक', 'माता, घर और मानसिक सुख'],
  <String>['PiK', 'पितृकारक', 'पिता, पूर्वज और अनुशासन'],
  <String>['PK', 'पुत्रकारक', 'संतान, शिष्य और सृजन'],
  <String>['GK', 'ज्ञातिकारक', 'प्रतिस्पर्धा, रोग और बाधाएँ'],
  <String>['DK', 'दारकारक', 'जीवनसाथी और साझेदारी'],
];

class KarakaResult {
  const KarakaResult({required this.karakas, required this.atmakaraka});

  final List<Karaka> karakas;
  final Karaka? atmakaraka;

  Karaka? byShort(String short) {
    for (final Karaka k in karakas) {
      if (k.shortName == short) return k;
    }
    return null;
  }
}

class KarakaEngine {
  const KarakaEngine._();

  /// Deterministic final tie-break (natural order; Rahu after Saturn).
  static const List<String> _naturalOrder = <String>[
    'sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn', 'rahu',
  ];

  static KarakaResult calculate(ChartPayload chart, {bool includeRahu = true}) {
    final List<PlanetPosition> pool = <PlanetPosition>[];
    for (final String id in <String>['sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn']) {
      final PlanetPosition? p = chart.planets[id];
      if (p != null) pool.add(p);
    }
    if (includeRahu) {
      final PlanetPosition? rahu = chart.planets['rahu'];
      if (rahu != null) pool.add(rahu);
    }

    double degreeFor(PlanetPosition p) =>
        p.id == 'rahu' ? (degPerRashi - p.degreeInRashi) : p.degreeInRashi;

    pool.sort((PlanetPosition a, PlanetPosition b) {
      final int byDegree = degreeFor(b).compareTo(degreeFor(a));
      if (byDegree != 0) return byDegree;
      // Equal degree-in-sign is not rare with rounded data and Dart's sort is
      // not stable; without a tie-break AK/AmK could flip between runs.
      final int byLongitude = b.nirayanaLon.compareTo(a.nirayanaLon);
      if (byLongitude != 0) return byLongitude;
      return _naturalOrder.indexOf(a.id).compareTo(_naturalOrder.indexOf(b.id));
    });

    final List<Karaka> result = <Karaka>[];
    for (int i = 0; i < pool.length && i < _karakaOrder.length; i++) {
      final PlanetPosition p = pool[i];
      final List<String> meta = _karakaOrder[i];
      result.add(Karaka(
        shortName: meta[0],
        nameHindi: meta[1],
        grahaId: p.id,
        grahaHindi: p.nameHindi,
        degrees: degreeFor(p),
        meaning: meta[2],
      ));
    }

    return KarakaResult(
      karakas: result,
      atmakaraka: result.isEmpty ? null : result.first,
    );
  }
}
