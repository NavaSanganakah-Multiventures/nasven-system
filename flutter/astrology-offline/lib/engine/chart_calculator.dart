// Chart calculation engine for D1, Moon, and D9 (Navamsha) charts.
// NASVEN Jyotish Offline. 100% offline pure Dart.

import 'dart:convert';

import 'constants.dart';
import 'ephemeris.dart';
import 'lagna.dart';

enum ChartType { d1, moon, d9 }

class HouseDetail {
  const HouseDetail({
    required this.houseNum,
    required this.rashi,
    required this.rashiName,
    required this.planets,
  });

  final int houseNum; // 1..12
  final int rashi; // 1..12
  final String rashiName;
  final List<String> planets;

  Map<String, Object?> toJson() => <String, Object?>{
    'house': houseNum,
    'rashi': rashi,
    'rashi_name': rashiName,
    'planets': planets,
  };
}

class ChartPayload {
  const ChartPayload({
    required this.chartType,
    required this.engineVersion,
    required this.computedAt,
    required this.lagnaRashi,
    required this.planets,
    required this.houses,
  });

  final String chartType;
  final String engineVersion;
  final String computedAt;
  final int lagnaRashi;
  final Map<String, PlanetPosition> planets;
  final Map<int, HouseDetail> houses;

  String toJsonString() {
    final Map<String, Object?> data = <String, Object?>{
      'chart_type': chartType,
      'engine_version': engineVersion,
      'computed_at': computedAt,
      'lagna_rashi': lagnaRashi,
      'planets': planets.map((k, v) => MapEntry(k, v.toJson())),
      'houses': houses.map((k, v) => MapEntry(k.toString(), v.toJson())),
    };
    return jsonEncode(data);
  }
}

class ChartCalculator {
  const ChartCalculator._();

  /// Calculates D1 (Lagna), Moon, or D9 (Navamsha) chart for given parameters.
  static ChartPayload computeChart({
    required ChartType type,
    required DateTime utcTime,
    required double latitude,
    required double longitude,
  }) {
    final PlanetPosition lagna = LagnaEngine.calculateLagna(
      utcTime: utcTime,
      latitude: latitude,
      longitude: longitude,
    );
    final Map<String, PlanetPosition> planets = EphemerisEngine.calculatePlanets(utcTime);

    switch (type) {
      case ChartType.d1:
        return _buildD1Chart(lagna, planets, utcTime);
      case ChartType.moon:
        return _buildMoonChart(lagna, planets, utcTime);
      case ChartType.d9:
        return _buildD9Chart(lagna, planets, utcTime);
    }
  }

  /// Builds a D1 chart from positions that were already computed.
  ///
  /// Used by the varga (divisional) builder and the live gochar timeline, so
  /// both reuse the engine's own house distribution instead of duplicating it.
  static ChartPayload buildD1FromPositions({
    required PlanetPosition lagna,
    required Map<String, PlanetPosition> planets,
    required DateTime utcTime,
  }) =>
      _buildD1Chart(lagna, planets, utcTime);

  static ChartPayload _buildD1Chart(
    PlanetPosition lagna,
    Map<String, PlanetPosition> planets,
    DateTime utcTime,
  ) {
    final Map<String, PlanetPosition> allBodies = Map.of(planets);
    allBodies['lagna'] = lagna;

    final Map<int, HouseDetail> houses = _distributeHouses(
      baseRashi: lagna.rashi,
      bodyRashiMap: allBodies.map((k, v) => MapEntry(k, v.rashi)),
    );

    return ChartPayload(
      chartType: 'd1',
      engineVersion: engineVersion,
      computedAt: utcTime.toIso8601String(),
      lagnaRashi: lagna.rashi,
      planets: allBodies,
      houses: houses,
    );
  }

  static ChartPayload _buildMoonChart(
    PlanetPosition lagna,
    Map<String, PlanetPosition> planets,
    DateTime utcTime,
  ) {
    final PlanetPosition moon = planets['moon']!;
    final Map<String, PlanetPosition> allBodies = Map.of(planets);
    allBodies['lagna'] = lagna;

    final Map<int, HouseDetail> houses = _distributeHouses(
      baseRashi: moon.rashi,
      bodyRashiMap: allBodies.map((k, v) => MapEntry(k, v.rashi)),
    );

    return ChartPayload(
      chartType: 'moon',
      engineVersion: engineVersion,
      computedAt: utcTime.toIso8601String(),
      lagnaRashi: moon.rashi,
      planets: allBodies,
      houses: houses,
    );
  }

  static ChartPayload _buildD9Chart(
    PlanetPosition lagna,
    Map<String, PlanetPosition> planets,
    DateTime utcTime,
  ) {
    final Map<String, PlanetPosition> allBodies = Map.of(planets);
    allBodies['lagna'] = lagna;

    final Map<String, PlanetPosition> navamshaBodies = <String, PlanetPosition>{};
    for (final entry in allBodies.entries) {
      navamshaBodies[entry.key] = _toNavamshaPosition(entry.value);
    }

    final int d9LagnaRashi = navamshaBodies['lagna']!.rashi;
    final Map<int, HouseDetail> houses = _distributeHouses(
      baseRashi: d9LagnaRashi,
      bodyRashiMap: navamshaBodies.map((k, v) => MapEntry(k, v.rashi)),
    );

    return ChartPayload(
      chartType: 'd9',
      engineVersion: engineVersion,
      computedAt: utcTime.toIso8601String(),
      lagnaRashi: d9LagnaRashi,
      planets: navamshaBodies,
      houses: houses,
    );
  }

  /// Classical Parashari Navamsha algorithm based on elemental triplicity.
  static PlanetPosition _toNavamshaPosition(PlanetPosition pos) {
    final int signIndex = pos.rashi - 1; // 0..11
    final double degreeInSign = pos.degreeInRashi;
    final int navamshaPart = (degreeInSign / (degPerRashi / 9.0)).floor().clamp(0, 8);

    // Triplicity starting signs: Fire -> Aries (0), Earth -> Capricorn (9),
    // Air -> Libra (6), Water -> Cancer (3)
    final int element = signIndex % 4;
    const List<int> startSigns = [0, 9, 6, 3];
    final int navamshaSignIndex = (startSigns[element] + navamshaPart) % 12;

    final double navamshaDeg = (degreeInSign % (degPerRashi / 9.0)) * 9.0;
    final double virtualNirayana = (navamshaSignIndex * degPerRashi) + navamshaDeg;

    return PlanetPosition.fromLongitude(
      id: pos.id,
      nameHindi: pos.nameHindi,
      nirayanaLon: virtualNirayana,
      shar: pos.shar,
      sharDisha: pos.sharDisha,
      gati: pos.gati,
      gatiType: pos.gatiType,
      gatiLabel: pos.gatiLabel,
      sharGati: pos.sharGati,
      sharGatiDisha: pos.sharGatiDisha,
    );
  }

  static Map<int, HouseDetail> _distributeHouses({
    required int baseRashi,
    required Map<String, int> bodyRashiMap,
  }) {
    final Map<int, HouseDetail> houses = <int, HouseDetail>{};
    for (int h = 1; h <= 12; h++) {
      final int rashi = ((baseRashi - 1 + (h - 1)) % 12) + 1;
      final List<String> planetsInHouse = <String>[];
      for (final entry in bodyRashiMap.entries) {
        if (entry.value == rashi) {
          planetsInHouse.add(entry.key);
        }
      }
      houses[h] = HouseDetail(
        houseNum: h,
        rashi: rashi,
        rashiName: rashiNamesHindi[rashi - 1],
        planets: planetsInHouse,
      );
    }
    return houses;
  }
}
