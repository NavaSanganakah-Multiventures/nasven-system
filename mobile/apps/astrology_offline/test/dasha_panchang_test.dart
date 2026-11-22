// Comprehensive tests for Vimshottari Dasha and Vedic Panchang engines.
// Pure Dart. 100% offline, zero network access required.

import 'dart:io';

import 'package:nasven_astrology_offline/engine/constants.dart';
import 'package:nasven_astrology_offline/engine/dasha.dart';
import 'package:nasven_astrology_offline/engine/panchang.dart';

void expect(bool condition, String message) {
  if (!condition) {
    stderr.writeln('FAILED: $message');
    exit(1);
  }
}

void main() {
  stdout.writeln('Testing Vimshottari Dasha Engine...');

  // 1. Total cycle duration
  final int totalYearsSum = vimshottariYears.reduce((a, b) => a + b);
  expect(totalYearsSum == 120, 'Vimshottari years sum must be 120, got: $totalYearsSum');
  stdout.writeln('  PASS: Vimshottari total duration = 120 years');

  // 2. Dasha calculation for Ashwini nakshatra (Ketu lord)
  final DateTime birthTime = DateTime.utc(1995, 10, 15, 3, 0, 0); // 08:30 IST
  // Moon at 5° Nirayana -> Ashwini 2nd pada (Ketu lord, 7 years total)
  const double moonAshwini = 5.0;
  final DashaTreeResult dashaKetu = DashaEngine.calculateVimshottari(
    birthDateUtc: birthTime,
    moonNirayanaLon: moonAshwini,
  );

  expect(dashaKetu.startingLord == 'केतु', 'Expected starting lord केतु, got: ${dashaKetu.startingLord}');
  expect(dashaKetu.balanceYearsAtBirth > 0 && dashaKetu.balanceYearsAtBirth < 7.0, 'Balance years out of bounds');
  expect(dashaKetu.mahadashas.length == 9, 'Must produce exactly 9 Mahadashas');
  stdout.writeln('  PASS: Starting lord ${dashaKetu.startingLord}, Balance = ${dashaKetu.balanceYearsAtBirth.toStringAsFixed(2)} yrs');

  // 3. Sequence and Antardashas
  final expectedLords = ['केतु', 'शुक्र', 'सूर्य', 'चंद्र', 'मंगल', 'राहु', 'गुरु', 'शनि', 'बुध'];
  for (int i = 0; i < 9; i++) {
    final md = dashaKetu.mahadashas[i];
    expect(md.lordHindi == expectedLords[i], 'MD $i lord mismatch');
    expect(md.antardashas.length == 9, 'MD ${md.lordHindi} must have 9 Antardashas');

    double sumAdYears = 0;
    for (final ad in md.antardashas) {
      sumAdYears += ad.durationYears;
    }
    expect((sumAdYears - md.durationYears).abs() < 0.0001, 'AD sum mismatch for MD ${md.lordHindi}');
  }
  stdout.writeln('  PASS: All 9 Mahadashas & 81 Antardashas verified with exact duration');

  // 4. Current active Dasha resolution
  final DateTime target2026 = DateTime.utc(2026, 11, 22, 6, 0, 0);
  final DashaTreeResult activeDasha = DashaEngine.calculateVimshottari(
    birthDateUtc: birthTime,
    moonNirayanaLon: moonAshwini,
    targetDateUtc: target2026,
  );
  expect(activeDasha.currentMahadasha != null, 'Active Mahadasha must not be null');
  expect(activeDasha.currentAntardasha != null, 'Active Antardasha must not be null');
  stdout.writeln('  PASS: Active Dasha in 2026 = MD ${activeDasha.currentMahadasha!.lordHindi} / AD ${activeDasha.currentAntardasha!.lordHindi}');

  // 5. JSON serialization of Dasha
  final Map<String, dynamic> dashaJson = activeDasha.toJson();
  expect(dashaJson['starting_lord'] == 'केतु', 'starting_lord mismatch in json');
  expect(dashaJson['mahadashas'] is List, 'mahadashas list missing');
  stdout.writeln('  PASS: Dasha JSON serialization matches specification');

  // 6. Panchang Engine
  stdout.writeln('Testing Vedic Panchang Engine...');
  const double lat = 28.6139; // New Delhi
  const double lon = 77.2090;

  final PanchangDetail panchang = PanchangEngine.calculatePanchang(
    utcTime: target2026,
    latitude: lat,
    longitude: lon,
    tzOffsetHours: 5.5,
  );

  // Tithi checks
  expect(panchang.tithiIndex >= 0 && panchang.tithiIndex < 30, 'Tithi index out of range');
  expect(panchang.tithiName.isNotEmpty, 'Tithi name empty');
  expect(panchang.paksha == 'शुक्ल' || panchang.paksha == 'कृष्ण', 'Paksha invalid');
  expect(panchang.tithiNumber >= 1 && panchang.tithiNumber <= 15, 'Tithi number invalid');
  expect(panchang.tithiProgressPercent >= 0.0 && panchang.tithiProgressPercent <= 100.0, 'Progress % invalid');
  stdout.writeln('  PASS: Tithi = ${panchang.paksha} ${panchang.tithiName} (${panchang.tithiProgressPercent.toStringAsFixed(1)}%)');

  // Nakshatra checks
  expect(panchang.nakshatraIndex >= 1 && panchang.nakshatraIndex <= 27, 'Nakshatra index invalid');
  expect(panchang.pada >= 1 && panchang.pada <= 4, 'Pada invalid');
  expect(panchang.nakshatraLord.isNotEmpty, 'Nakshatra lord empty');
  stdout.writeln('  PASS: Nakshatra = ${panchang.nakshatraName} (पद ${panchang.pada}, स्वामी ${panchang.nakshatraLord})');

  // Yoga checks
  expect(panchang.yogaIndex >= 1 && panchang.yogaIndex <= 27, 'Yoga index invalid');
  expect(panchang.yogaName.isNotEmpty, 'Yoga name empty');
  stdout.writeln('  PASS: Yoga = ${panchang.yogaName}');

  // Karana checks
  expect(panchang.karanaIndex >= 1 && panchang.karanaIndex <= 60, 'Karana index invalid');
  expect(panchang.karanaName.isNotEmpty, 'Karana name empty');
  stdout.writeln('  PASS: Karana = ${panchang.karanaName}');

  // Vaar & Sun timings
  expect(panchang.vaarName.isNotEmpty, 'Vaar empty');
  expect(RegExp(r'^\d{2}:\d{2}$').hasMatch(panchang.sunriseTime), 'Sunrise format invalid');
  expect(RegExp(r'^\d{2}:\d{2}$').hasMatch(panchang.sunsetTime), 'Sunset format invalid');
  stdout.writeln('  PASS: Vaar = ${panchang.vaarName}, Sunrise = ${panchang.sunriseTime}, Sunset = ${panchang.sunsetTime}');

  // JSON serialization
  final Map<String, dynamic> panchangJson = panchang.toJson();
  expect(panchangJson['tithi'] is Map, 'tithi block missing');
  expect(panchangJson['nakshatra'] is Map, 'nakshatra block missing');
  expect(panchangJson['timing'] is Map, 'timing block missing');
  stdout.writeln('  PASS: Panchang JSON contract matches specification');

  stdout.writeln('\nALL DASHA & PANCHANG TESTS PASSED!');
}
