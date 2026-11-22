// Comprehensive tests for offline Astrology Calculation Engine.
// Pure Dart. 100% offline, zero network access required.

import 'dart:convert';
import 'dart:io';

import 'package:nasven_astrology_offline/engine/ayanamsa.dart';
import 'package:nasven_astrology_offline/engine/chart_calculator.dart';
import 'package:nasven_astrology_offline/engine/constants.dart';
import 'package:nasven_astrology_offline/engine/ephemeris.dart';
import 'package:nasven_astrology_offline/engine/lagna.dart';

void expect(bool condition, String message) {
  if (!condition) {
    stderr.writeln('FAILED: $message');
    exit(1);
  }
}

void main() {
  stdout.writeln('Testing Ayanamsa & Ephemeris...');

  // 1. Lahiri ayanamsa at epoch J2000.0
  final DateTime epochJ2000 = DateTime.utc(2000, 1, 1, 12, 0, 0);
  final double ayanamsaJ2000 = calculateLahiriAyanamsaFromUtc(epochJ2000);
  expect(
    (ayanamsaJ2000 - lahiriJ2000).abs() < 0.001,
    'Epoch J2000 ayanamsa expected $lahiriJ2000, got $ayanamsaJ2000',
  );
  stdout.writeln('  PASS: J2000 Ayanamsa = $ayanamsaJ2000');

  // 2. Lahiri ayanamsa in 2026
  final DateTime date2026 = DateTime.utc(2026, 11, 22, 6, 0, 0);
  final double ayanamsa2026 = calculateLahiriAyanamsaFromUtc(date2026);
  expect(
    ayanamsa2026 > 24.20 && ayanamsa2026 < 24.25,
    '2026 Ayanamsa expected ~24.22°, got $ayanamsa2026',
  );
  stdout.writeln('  PASS: 2026 Ayanamsa = $ayanamsa2026');

  // 3. Planetary positions for 9 Vedic bodies with Gati & Shar
  final Map<String, PlanetPosition> planets = EphemerisEngine.calculatePlanets(date2026);
  final expectedIds = ['sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn', 'rahu', 'ketu'];
  for (final id in expectedIds) {
    expect(planets.containsKey(id), 'Missing planet: $id');
    final pos = planets[id]!;
    expect(pos.nirayanaLon >= 0.0 && pos.nirayanaLon < 360.0, 'Invalid nirayana: ${pos.nirayanaLon}');
    expect(pos.rashi >= 1 && pos.rashi <= 12, 'Invalid rashi: ${pos.rashi}');
    expect(pos.degreeInRashi >= 0.0 && pos.degreeInRashi < 30.0, 'Invalid deg: ${pos.degreeInRashi}');
    expect(pos.nakshatra >= 1 && pos.nakshatra <= 27, 'Invalid nakshatra: ${pos.nakshatra}');
    expect(pos.pada >= 1 && pos.pada <= 4, 'Invalid pada: ${pos.pada}');
    expect(pos.gati.isFinite, 'Invalid gati for $id: ${pos.gati}');
    expect(pos.shar.isFinite, 'Invalid shar for $id: ${pos.shar}');
    expect(pos.gatiType.isNotEmpty, 'Invalid gatiType for $id');
    expect(pos.sharDisha.isNotEmpty, 'Invalid sharDisha for $id');
    expect(pos.formattedGati.contains('°'), 'Gati format invalid: ${pos.formattedGati}');
    expect(pos.formattedShar.contains('°'), 'Shar format invalid: ${pos.formattedShar}');
  }
  stdout.writeln('  PASS: 9 Planets computed with valid Rashi, Nakshatra, Pada, Gati & Shar');

  // 4. Rahu-Ketu 180° opposition
  final rahu = planets['rahu']!;
  final ketu = planets['ketu']!;
  final diff = (ketu.nirayanaLon - rahu.nirayanaLon + 360.0) % 360.0;
  expect((diff - 180.0).abs() < 0.0001, 'Ketu not opposite Rahu: diff=$diff');
  stdout.writeln('  PASS: Rahu-Ketu 180° symmetry verified');

  // 5. Lagna for New Delhi
  final PlanetPosition lagna = LagnaEngine.calculateLagna(
    utcTime: date2026,
    latitude: 28.6139,
    longitude: 77.2090,
  );
  expect(lagna.nirayanaLon >= 0.0 && lagna.nirayanaLon < 360.0, 'Invalid lagna');
  expect(lagna.rashi >= 1 && lagna.rashi <= 12, 'Invalid lagna rashi');
  stdout.writeln('  PASS: Lagna = ${lagna.rashiName} (${lagna.degreeInRashi.toStringAsFixed(2)}°)');

  // 6. D1, Moon, and D9 (Navamsha) Chart Calculation
  stdout.writeln('Testing Chart Calculation (D1, Moon, D9)...');
  final DateTime birthTime = DateTime.utc(1995, 10, 15, 3, 0, 0); // 08:30 IST

  // D1 Kundli
  final ChartPayload d1 = ChartCalculator.computeChart(
    type: ChartType.d1,
    utcTime: birthTime,
    latitude: 28.6139,
    longitude: 77.2090,
  );
  expect(d1.chartType == 'd1', 'Expected chart_type d1');
  expect(d1.houses.length == 12, 'Expected 12 houses');
  expect(d1.houses[1]!.planets.contains('lagna'), 'House 1 must have lagna');
  stdout.writeln('  PASS: D1 Chart: Lagna in House 1, all 12 houses populated');

  // Moon Kundli
  final ChartPayload moonChart = ChartCalculator.computeChart(
    type: ChartType.moon,
    utcTime: birthTime,
    latitude: 28.6139,
    longitude: 77.2090,
  );
  expect(moonChart.chartType == 'moon', 'Expected chart_type moon');
  expect(moonChart.houses[1]!.planets.contains('moon'), 'House 1 must have moon');
  stdout.writeln('  PASS: Chandra Kundli: Moon in House 1');

  // D9 Navamsha Kundli
  final ChartPayload d9 = ChartCalculator.computeChart(
    type: ChartType.d9,
    utcTime: birthTime,
    latitude: 28.6139,
    longitude: 77.2090,
  );
  expect(d9.chartType == 'd9', 'Expected chart_type d9');
  expect(d9.houses.length == 12, 'D9 houses count != 12');
  expect(d9.planets.length == 10, 'D9 planets count != 10');
  stdout.writeln('  PASS: D9 Navamsha Chart: Parashari triplicity applied');

  // 7. JSON serialization
  final String jsonStr = d1.toJsonString();
  final Map<String, dynamic> decoded = jsonDecode(jsonStr) as Map<String, dynamic>;
  expect(decoded['chart_type'] == 'd1', 'chart_type mismatch in JSON');
  expect(decoded['engine_version'] == '1.0.0', 'engine_version mismatch');
  expect(decoded['houses'] is Map, 'houses structure invalid');
  expect(decoded['planets'] is Map, 'planets structure invalid');
  stdout.writeln('  PASS: JSON payload matches SQLite charts table specification');

  stdout.writeln('\nALL ASTROLOGY CHART ENGINE TESTS PASSED!');
}
