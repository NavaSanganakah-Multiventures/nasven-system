// Unit and widget tests for Yogini Dasha (36-year cycle) & DashaTab switcher.

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:nasven_astrology_offline/engine/dasha.dart';
import 'package:nasven_astrology_offline/engine/yogini_dasha.dart';
import 'package:nasven_astrology_offline/screens/tabs/dasha_tab.dart';

void main() {
  group('YoginiDashaEngine', () {
    test('8 Yogini years sum to 36 and starting index matches BPHS', () {
      expect(yoginiYears.reduce((int a, int b) => a + b), 36);
      // Ashwini (0 -> nakNum 1): (1+3)%8 = 4 -> index 3 (भ्रामरी / मंगल)
      expect(yoginiNamesHindi[YoginiDashaEngine.startingIndexForNakshatra(0)], 'भ्रामरी');
      // Rohini (3 -> nakNum 4): (4+3)%8 = 7 -> index 6 (सिद्धा / शुक्र)
      expect(yoginiNamesHindi[YoginiDashaEngine.startingIndexForNakshatra(3)], 'सिद्धा');
      // Hasta (12 -> nakNum 13): (13+3)%8 = 0 -> index 7 (संकटा / राहु)
      expect(yoginiNamesHindi[YoginiDashaEngine.startingIndexForNakshatra(12)], 'संकटा');
      // Ardra (5 -> nakNum 6): (6+3)%8 = 1 -> index 0 (मंगला / चन्द्र)
      expect(yoginiNamesHindi[YoginiDashaEngine.startingIndexForNakshatra(5)], 'मंगला');
    });

    test('computes antardasha sums, multi-cycle coverage, and active chain', () {
      final DateTime birth = DateTime.utc(1980, 5, 10, 4, 30);
      final DateTime target = DateTime.utc(2026, 12, 9, 6, 0); // age 46 (>36 yrs)
      final YoginiDashaResult res = YoginiDashaEngine.calculate(
        birthDateUtc: birth,
        moonNirayanaLon: 42.0, // Rohini -> Siddha (7 yrs)
        targetDateUtc: target,
      );

      expect(res.startingYogini, 'सिद्धा');
      expect(res.startingLord, 'शुक्र');
      expect(res.balanceYearsAtBirth, inInclusiveRange(0.0, 7.0));
      expect(res.mahadashas.length, greaterThanOrEqualTo(16)); // 2+ cycles
      expect(res.currentMahadasha, isNotNull);
      expect(res.currentAntardasha, isNotNull);
      expect(res.currentPratyantar, isNotNull);
      expect(res.currentMahadasha!.contains(target), isTrue);
      expect(res.currentAntardasha!.contains(target), isTrue);
      expect(res.currentPratyantar!.contains(target), isTrue);

      for (final YoginiMahadashaPeriod md in res.mahadashas.take(8)) {
        expect(md.antardashas, hasLength(8));
        final double adSum = md.antardashas
            .map((YoginiAntardashaPeriod a) => a.durationYears)
            .reduce((double a, double b) => a + b);
        expect(adSum, closeTo(md.durationYears, 1e-6));
      }
    });

    test('pratyantardashas tile parent antardasha exactly', () {
      final YoginiDashaResult res = YoginiDashaEngine.calculate(
        birthDateUtc: DateTime.utc(1995, 1, 1, 6, 0),
        moonNirayanaLon: 5.0,
        targetDateUtc: DateTime.utc(2026, 1, 1, 6, 0),
      );
      final YoginiAntardashaPeriod ad = res.currentAntardasha!;
      final List<YoginiPratyantarPeriod> pds =
          YoginiDashaEngine.pratyantardashas(ad);
      expect(pds, hasLength(8));
      expect(pds.first.startDate, ad.startDate);
      expect(pds.last.endDate, ad.endDate);
      expect(pds.first.yoginiName, ad.yoginiName);
    });
  });

  group('DashaTab switcher', () {
    testWidgets('switches between Vimshottari and Yogini dasha views',
        (WidgetTester tester) async {
      final DateTime birth = DateTime.utc(1995, 10, 24, 5, 0);
      final DashaTreeResult tree = DashaEngine.calculateVimshottari(
        birthDateUtc: birth,
        moonNirayanaLon: 195.0,
        targetDateUtc: DateTime.utc(2026, 12, 9, 6, 0),
      );

      await tester.pumpWidget(
        MaterialApp(home: Scaffold(body: DashaTab(dashaResult: tree))),
      );
      await tester.pump();

      expect(find.text('विंशोत्तरी (120 वर्ष)'), findsOneWidget);
      expect(find.text('योगिनी (36 वर्ष)'), findsOneWidget);
      expect(find.text('वर्तमान सक्रिय दशा (Current Dasha)'), findsOneWidget);

      await tester.tap(find.text('योगिनी (36 वर्ष)'));
      await tester.pumpAndSettle();

      expect(find.text('वर्तमान सक्रिय योगिनी दशा'), findsOneWidget);
      expect(tester.takeException(), isNull);
    });
  });
}
