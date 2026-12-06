// गोचर फल — where the transiting grahas sit from the natal Moon.
//
// Sade Sati, dhaiya and ashtama shani are the three things a client asks about
// first, so they get a named status rather than a bare house number.

import 'ephemeris.dart';
import 'chart_calculator.dart';
import 'constants.dart';

class GocharStatus {
  const GocharStatus({
    required this.title,
    required this.detail,
    required this.isActive,
    required this.severity,
  });

  final String title;
  final String detail;
  final bool isActive;

  /// 0 शांत, 1 सामान्य, 2 सतर्क, 3 गंभीर
  final int severity;
}

class TransitRow {
  const TransitRow({
    required this.grahaHindi,
    required this.rashiName,
    required this.houseFromMoon,
    required this.retrograde,
  });

  final String grahaHindi;
  final String rashiName;
  final int houseFromMoon;
  final bool retrograde;
}

class GocharPhalaResult {
  const GocharPhalaResult({
    required this.statuses,
    required this.rows,
    required this.moonRashiName,
  });

  final List<GocharStatus> statuses;
  final List<TransitRow> rows;
  final String moonRashiName;
}

class GocharPhalaEngine {
  const GocharPhalaEngine._();

  /// [natal] is the birth chart, [transit] the sky right now.
  static GocharPhalaResult calculate({
    required ChartPayload natal,
    required ChartPayload transit,
  }) {
    final PlanetPosition? natalMoon = natal.planets['moon'];
    final PlanetPosition? saturn = transit.planets['saturn'];
    final PlanetPosition? jupiter = transit.planets['jupiter'];

    final List<GocharStatus> statuses = <GocharStatus>[];
    int saturnHouse = 0;

    if (natalMoon != null && saturn != null) {
      saturnHouse = ((saturn.rashi - natalMoon.rashi) % 12 + 12) % 12 + 1;

      if (saturnHouse == 12 || saturnHouse == 1 || saturnHouse == 2) {
        final String phase = saturnHouse == 12
            ? 'प्रथम चरण (आरंभ)'
            : (saturnHouse == 1 ? 'द्वितीय चरण (शिखर)' : 'तृतीय चरण (अंत)');
        statuses.add(GocharStatus(
          title: 'साढ़े साती — सक्रिय',
          detail: 'शनि जन्म-चन्द्र से $saturnHouse वें भाव में · $phase',
          isActive: true,
          severity: saturnHouse == 1 ? 3 : 2,
        ));
      } else {
        statuses.add(const GocharStatus(
          title: 'साढ़े साती — नहीं',
          detail: 'शनि जन्म-चन्द्र से 12, 1 या 2 भाव में नहीं है',
          isActive: false,
          severity: 0,
        ));
      }

      if (saturnHouse == 4 || saturnHouse == 8) {
        statuses.add(GocharStatus(
          title: saturnHouse == 8 ? 'अष्टम शनि (दशा-कष्ट)' : 'कण्टक शनि (चतुर्थ)',
          detail: 'शनि जन्म-चन्द्र से $saturnHouse वें भाव में — मन और घर पर भार',
          isActive: true,
          severity: 2,
        ));
      }

      if (saturnHouse == 7) {
        statuses.add(const GocharStatus(
          title: 'शनि की सप्तम दृष्टि',
          detail: 'शनि जन्म-चन्द्र के सम्मुख — साझेदारी में धैर्य रखें',
          isActive: true,
          severity: 1,
        ));
      }
    }

    if (natalMoon != null && jupiter != null) {
      final int jupiterHouse = ((jupiter.rashi - natalMoon.rashi) % 12 + 12) % 12 + 1;
      if (jupiterHouse == 2 || jupiterHouse == 5 || jupiterHouse == 7 || jupiterHouse == 9 || jupiterHouse == 11) {
        statuses.add(GocharStatus(
          title: 'गुरु का शुभ गोचर',
          detail: 'गुरु जन्म-चन्द्र से $jupiterHouse वें भाव में — वृद्धि और शुभ फल',
          isActive: true,
          severity: 0,
        ));
      }
    }

    final List<TransitRow> rows = <TransitRow>[];
    if (natalMoon != null) {
      for (final String id in <String>['sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn', 'rahu', 'ketu']) {
        final PlanetPosition? p = transit.planets[id];
        if (p == null) continue;
        rows.add(TransitRow(
          grahaHindi: p.nameHindi,
          rashiName: p.rashiName,
          houseFromMoon: ((p.rashi - natalMoon.rashi) % 12 + 12) % 12 + 1,
          retrograde: p.isRetrograde,
        ));
      }
    }

    return GocharPhalaResult(
      statuses: statuses,
      rows: rows,
      moonRashiName: natalMoon?.rashiName ?? rashiNamesHindi.first,
    );
  }
}
