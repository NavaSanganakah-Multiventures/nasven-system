// सुदर्शन चक्र — the three-chart view.

import 'chart_calculator.dart';
import 'ephemeris.dart';

class SudarshanRow {
  const SudarshanRow({
    required this.bodyHindi,
    required this.rashiName,
    required this.fromLagna,
    required this.fromMoon,
    required this.fromSun,
  });

  final String bodyHindi;
  final String rashiName;
  final int fromLagna;
  final int fromMoon;
  final int fromSun;

  bool get agrees => fromLagna == fromMoon && fromMoon == fromSun;
}

class SudarshanResult {
  const SudarshanResult({
    required this.rows,
    required this.lagnaRashi,
    required this.moonRashi,
    required this.sunRashi,
  });

  final List<SudarshanRow> rows;
  final String lagnaRashi;
  final String moonRashi;
  final String sunRashi;
}

class SudarshanEngine {
  const SudarshanEngine._();

  static SudarshanResult calculate(ChartPayload chart) {
    final PlanetPosition? lagna = chart.planets['lagna'];
    final PlanetPosition? moon = chart.planets['moon'];
    final PlanetPosition? sun = chart.planets['sun'];

    int houseFrom(int baseRashi, int rashi) {
      int h = (rashi - baseRashi) % 12;
      if (h < 0) h += 12;
      return h + 1;
    }

    final List<SudarshanRow> rows = <SudarshanRow>[];
    for (final MapEntry<String, PlanetPosition> e in chart.planets.entries) {
      if (e.key == 'lagna') continue;
      final PlanetPosition p = e.value;
      rows.add(SudarshanRow(
        bodyHindi: p.nameHindi,
        rashiName: p.rashiName,
        fromLagna: houseFrom(lagna?.rashi ?? 1, p.rashi),
        fromMoon: houseFrom(moon?.rashi ?? 1, p.rashi),
        fromSun: houseFrom(sun?.rashi ?? 1, p.rashi),
      ));
    }

    return SudarshanResult(
      rows: rows,
      lagnaRashi: lagna?.rashiName ?? '—',
      moonRashi: moon?.rashiName ?? '—',
      sunRashi: sun?.rashiName ?? '—',
    );
  }
}
