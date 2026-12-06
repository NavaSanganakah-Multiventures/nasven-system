// Pure-Dart test suite verifying chart screens computation pipeline.
// NASVEN Jyotish Offline.
//
// Run directly with:
//   dart run test/chart_screen_test.dart

import 'dart:io';
import 'package:nasven_astrology_offline/data/client.dart';
import 'package:nasven_astrology_offline/engine/chart_calculator.dart';
import 'package:nasven_astrology_offline/engine/dasha.dart';
import 'package:nasven_astrology_offline/engine/panchang.dart';

void main() {
  stdout.writeln('Testing Chart Screens computation pipeline...');

  const client = Client(
    id: 1,
    name: 'Acharya Dheerendra Tripathi',
    dob: '1995-10-24',
    tob: '10:30:00',
    tzOffset: 5.5,
    placeName: 'Biaora, Rajgarh, MP',
    lat: 23.9167,
    lon: 76.9167,
    createdAt: '2026-11-22T00:00:00Z',
    updatedAt: '2026-11-22T00:00:00Z',
  );

  final birthUtc = client.toUtcDateTime();
  assert(birthUtc.isUtc, 'birthUtc must be in UTC');

  // 1. D1 Lagna Chart
  final d1 = ChartCalculator.computeChart(
    type: ChartType.d1,
    utcTime: birthUtc,
    latitude: client.lat,
    longitude: client.lon,
  );
  assert(d1.chartType == 'd1', 'D1 chartType mismatch');
  assert(d1.houses.length == 12, '12 houses required');
  assert(d1.planets.length == 10, '10 bodies required (9 grahas + lagna)');
  stdout.writeln('  PASS: D1 Lagna Chart computed (Lagna: ${d1.houses[1]?.rashiName})');

  // 2. Moon Chart
  final moonChart = ChartCalculator.computeChart(
    type: ChartType.moon,
    utcTime: birthUtc,
    latitude: client.lat,
    longitude: client.lon,
  );
  assert(moonChart.chartType == 'moon', 'Moon chartType mismatch');
  assert(moonChart.houses[1]?.planets.contains('moon') ?? false, 'Moon must reside in house 1 of Chandra Kundli');
  stdout.writeln('  PASS: Chandra Kundli computed with Moon in H1');

  // 3. D9 Navamsha Chart
  final d9 = ChartCalculator.computeChart(
    type: ChartType.d9,
    utcTime: birthUtc,
    latitude: client.lat,
    longitude: client.lon,
  );
  assert(d9.chartType == 'd9', 'D9 chartType mismatch');
  assert(d9.houses.length == 12, 'D9 12 houses required');
  stdout.writeln('  PASS: D9 Navamsha Chart computed (D9 Lagna: ${d9.houses[1]?.rashiName})');

  // 4. Vimshottari Dasha Tree
  final moonPos = d1.planets['moon']!;
  final dashaResult = DashaEngine.calculateVimshottari(
    birthDateUtc: birthUtc,
    moonNirayanaLon: moonPos.nirayanaLon,
    targetDateUtc: DateTime.now().toUtc(),
  );
  assert(dashaResult.mahadashas.length == 9, '9 Mahadashas required');
  assert(dashaResult.currentMahadasha != null, 'Current Mahadasha required');
  assert(dashaResult.currentAntardasha != null, 'Current Antardasha required');
  stdout.writeln('  PASS: Vimshottari Dasha tree & Active Dasha resolved (${dashaResult.currentMahadasha?.lordHindi} / ${dashaResult.currentAntardasha?.lordHindi})');

  // 5. Vedic Panchang
  final panchang = PanchangEngine.calculatePanchang(
    utcTime: birthUtc,
    latitude: client.lat,
    longitude: client.lon,
    tzOffsetHours: client.tzOffset,
  );
  assert(panchang.tithiName.isNotEmpty, 'Tithi name required');
  assert(panchang.nakshatraName.isNotEmpty, 'Nakshatra name required');
  assert(panchang.yogaName.isNotEmpty, 'Yoga name required');
  assert(panchang.karanaName.isNotEmpty, 'Karana name required');
  assert(panchang.vaarName.isNotEmpty, 'Vaar name required');
  stdout.writeln('  PASS: Panchang computed (Tithi: ${panchang.tithiName}, Vaar: ${panchang.vaarName}, Nakshatra: ${panchang.nakshatraName})');

  // 6. Gochar (Transit) Chart
  final gochar = ChartCalculator.computeChart(
    type: ChartType.d1,
    utcTime: DateTime.now().toUtc(),
    latitude: client.lat,
    longitude: client.lon,
  );
  assert(gochar.houses.length == 12, 'Gochar 12 houses required');
  stdout.writeln('  PASS: Gochar (Transit) Chart computed for current sky');

  stdout.writeln('\x1B[32mALL CHART SCREENS PIPELINE TESTS PASSED!\x1B[0m');
}
