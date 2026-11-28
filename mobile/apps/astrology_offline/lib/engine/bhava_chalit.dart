// भाव चलित — the cusp (bhava) chart.

import 'chart_calculator.dart';
import 'constants.dart';
import 'ephemeris.dart';

class BhavaRow {
  const BhavaRow({
    required this.bodyId,
    required this.bodyHindi,
    required this.longitude,
    required this.rashiName,
    required this.rashiHouse,
    required this.bhava,
  });

  final String bodyId;
  final String bodyHindi;
  final double longitude;
  final String rashiName;
  final int rashiHouse;
  final int bhava;

  bool get shifted => rashiHouse != bhava;
}

class BhavaChalitResult {
  const BhavaChalitResult({required this.rows, required this.lagnaLongitude});

  final List<BhavaRow> rows;
  final double lagnaLongitude;
}

class BhavaChalitEngine {
  const BhavaChalitEngine._();

  static BhavaChalitResult calculate(ChartPayload chart) {
    final PlanetPosition? lagna = chart.planets['lagna'];
    final double lagnaLon = lagna?.nirayanaLon ?? 0;

    int rashiHouseOf(int rashi) {
      int h = (rashi - (lagna?.rashi ?? 1)) % 12;
      if (h < 0) h += 12;
      return h + 1;
    }

    int bhavaOf(double lon) {
      double diff = (lon - lagnaLon) % 360;
      if (diff < 0) diff += 360;
      final double shifted = (diff + 15) % 360;
      return (shifted / degPerRashi).floor() + 1;
    }

    final List<BhavaRow> rows = <BhavaRow>[];
    for (final MapEntry<String, PlanetPosition> e in chart.planets.entries) {
      if (e.key == 'lagna') continue;
      final PlanetPosition p = e.value;
      rows.add(BhavaRow(
        bodyId: e.key,
        bodyHindi: p.nameHindi,
        longitude: p.nirayanaLon,
        rashiName: p.rashiName,
        rashiHouse: rashiHouseOf(p.rashi),
        bhava: bhavaOf(p.nirayanaLon),
      ));
    }

    rows.sort((BhavaRow a, BhavaRow b) => a.bhava.compareTo(b.bhava));
    return BhavaChalitResult(rows: rows, lagnaLongitude: lagnaLon);
  }

  static String bhavaName(int bhava) {
    const List<String> names = <String>[
      'प्रथम', 'द्वितीय', 'तृतीय', 'चतुर्थ', 'पंचम', 'षष्ठ',
      'सप्तम', 'अष्टम', 'नवम', 'दशम', 'एकादश', 'द्वादश',
    ];
    if (bhava < 1 || bhava > 12) return '—';
    return names[bhava - 1];
  }
}
