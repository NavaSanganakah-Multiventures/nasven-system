import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:nasven_astrology_offline/data/client.dart';
import 'package:nasven_astrology_offline/engine/chart_calculator.dart';
import 'package:nasven_astrology_offline/engine/dosha.dart';
import 'package:nasven_astrology_offline/engine/ephemeris.dart';
import 'package:nasven_astrology_offline/engine/gun_milan.dart';
import 'package:nasven_astrology_offline/engine/kundli_basic.dart';
import 'package:nasven_astrology_offline/screens/dosha_info_screen.dart';

PlanetPosition position(String id, double longitude) =>
    PlanetPosition.fromLongitude(
      id: id,
      nameHindi: id,
      nirayanaLon: longitude,
    );

void main() {
  test('Vashya resolves both halves of Sagittarius and Capricorn', () {
    for (final longitude in [254.9, 255.1, 284.9, 285.1]) {
      final moon = position('moon', longitude);
      expect(KundliBasicEngine.fromMoon(moon).vashya,
          GunMilanEngine.vashyaName(moon));
    }
  });
  test('Kaal Sarp exposes incomplete data explicitly', () {
    expect(DoshaEngine.kaalSarp(planets: {}).isDataComplete, isFalse);
    expect(
        DoshaEngine.kaalSarp(planets: {
          'rahu': position('rahu', 0),
          'ketu': position('ketu', 180)
        }).isDataComplete,
        isFalse);
  });

  test('all nakshatras show a paya and agree with match profile', () {
    for (int nakshatra = 1; nakshatra <= 27; nakshatra++) {
      final moon = position('moon', (nakshatra - 1) * (360 / 27) + 0.1);
      expect(DoshaEngine.paya(moon).name, isNot('—'), reason: '$nakshatra');
      final profile = KundliBasicEngine.fromMoon(moon);
      expect(profile.gana, GunMilanEngine.ganaNameForNakshatra(nakshatra));
      expect(profile.yoni, GunMilanEngine.yoniNameForNakshatra(nakshatra));
    }
  });

  test('missing Mars is unknown, never a negative finding', () {
    expect(DoshaEngine.mangalDosha(lagnaRashi: 1, moonRashi: 1, planets: {}),
        isNull);
  });

  test('Mangal uses the Moon and Lagna independently', () {
    final result = DoshaEngine.mangalDosha(
      lagnaRashi: 1,
      moonRashi: 4,
      planets: {'mars': position('mars', 30)},
    );
    expect(result!.lagnaHouse, 2);
    expect(result.moonHouse, 11);
    expect(result.fromLagna, isTrue);
    expect(result.fromMoon, isFalse);
  });

  test('Kaal Sarp checks nirayana longitudes across the node axis', () {
    final planets = <String, PlanetPosition>{
      'rahu': position('rahu', 0),
      'ketu': position('ketu', 180),
      for (final id in [
        'sun',
        'moon',
        'mars',
        'mercury',
        'jupiter',
        'venus',
        'saturn'
      ])
        id: position(id, 90),
    };
    expect(DoshaEngine.kaalSarp(planets: planets).isPossible, isTrue);
    planets['saturn'] = position('saturn', 270);
    expect(DoshaEngine.kaalSarp(planets: planets).isPossible, isFalse);
    planets.remove('moon');
    expect(DoshaEngine.kaalSarp(planets: planets).note, contains('अधूरी'));
  });

  testWidgets('DoshaInfoScreen renders the dosha sections', (tester) async {
    const client = Client(
      id: 1,
      name: 'परीक्षण जातक',
      dob: '1995-10-24',
      tob: '10:30:00',
      tzOffset: 5.5,
      placeName: 'उज्जैन',
      lat: 23.1765,
      lon: 75.7885,
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    );
    final d1 = ChartCalculator.computeChart(
      type: ChartType.d1,
      utcTime: DateTime.utc(1995, 10, 24, 5, 0),
      latitude: 23.1765,
      longitude: 75.7885,
    );

    await tester.pumpWidget(
      MaterialApp(home: DoshaInfoScreen(client: client, d1: d1)),
    );
    await tester.pump();

    expect(find.text('राशि / नक्षत्र / दोष जानकारी'), findsOneWidget);
    expect(find.text('मूल जन्म विवरण'), findsOneWidget);

    await tester.scrollUntilVisible(find.text('मंगल दोष'), 300);
    expect(find.text('मंगल दोष'), findsOneWidget);

    await tester.scrollUntilVisible(find.text('काल सर्प दोष'), 300);
    expect(find.text('काल सर्प दोष'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  test('kundli tab order places paya/rashi info between Lagna and Chandra',
      () {
    final String src =
        File('lib/screens/chart_screen.dart').readAsStringSync();
    final int lagna = src.indexOf("Tab(text: 'लग्न (D1)')");
    final int dosha = src.indexOf("Tab(text: 'पाया / राशि')");
    final int chandra = src.indexOf("Tab(text: 'चन्द्र')");

    expect(lagna, greaterThanOrEqualTo(0), reason: 'लग्न tab missing');
    expect(dosha, greaterThan(lagna),
        reason: 'पाया / राशि tab must follow लग्न');
    expect(chandra, greaterThan(dosha),
        reason: 'चन्द्र must follow पाया / राशि tab');
    expect(src, contains('length: 12'));
    expect(
      src,
      contains('DoshaInfoBody(client: widget.client, d1: _d1Chart)'),
    );
  });
}
