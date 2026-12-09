// Unit tests for SvgChart and ReportGenerator.
// NASVEN Jyotish Offline. Pure Dart.

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:nasven_astrology_offline/data/app_database.dart';
import 'package:nasven_astrology_offline/data/client.dart';
import 'package:nasven_astrology_offline/engine/chart_calculator.dart';
import 'package:nasven_astrology_offline/engine/dasha.dart';
import 'package:nasven_astrology_offline/engine/panchang.dart';
import 'package:nasven_astrology_offline/report/report_generator.dart';
import 'package:nasven_astrology_offline/widgets/north_indian_chart.dart';
import 'package:nasven_astrology_offline/widgets/south_indian_chart.dart';

void main() {
  group('SvgChart tests', () {
    test('buildSvg produces valid SVG string with required geometric elements', () {
      final utc = DateTime.utc(2026, 10, 16, 9, 47, 35);
      final chart = ChartCalculator.computeChart(
        type: ChartType.d1,
        utcTime: utc,
        latitude: 23.85,
        longitude: 77.03,
      );

      final svg = ReportGenerator.buildNorthIndianSvg(chart, size: 300);

      expect(svg.contains('<svg viewBox="0 0 400 400"'), isTrue);
      expect(svg.contains('xmlns="http://www.w3.org/2000/svg"'), isTrue);
      expect(svg.contains('<polygon points="200,0 400,200 200,400 0,200"'), isTrue);
      expect(svg.contains('</svg>'), isTrue);

      // Verify rashi numbers 1..12 are present
      for (int r = 1; r <= 12; r++) {
        expect(svg.contains('font-size="13" font-weight="bold" text-anchor="middle" font-family="sans-serif">$r</text>'), isTrue);
      }
    });
  });

  group('South Indian chart', () {
    ChartPayload chart() => ChartCalculator.computeChart(
          type: ChartType.d1,
          utcTime: DateTime.utc(2026, 10, 16, 9, 47, 35),
          latitude: 23.85,
          longitude: 77.03,
        );

    test('SVG keeps the twelve signs fixed and marks the lagna', () {
      final ChartPayload d1 = chart();
      final String svg = ReportGenerator.buildSouthIndianSvg(d1, size: 300);

      expect(svg.contains('<svg viewBox="0 0 400 400"'), isTrue);
      expect(svg.contains('width="300" height="300"'), isTrue);
      for (int rashi = 1; rashi <= 12; rashi++) {
        expect(svg.contains('>$rashi</text>'), isTrue,
            reason: 'sign $rashi must have a fixed cell');
      }
      // The lagna slash is the only two-pixel gold stroke in the SVG.
      expect(svg.contains('stroke-width="2"'), isTrue);
      // Each graha prints its own coloured abbreviation inside its sign cell;
      // deriving expectations from the chart keeps this independent of date.
      for (final String planet in d1.planets.keys) {
        final String abbr = planetHindiAbbr[planet] ?? planet;
        expect(svg.contains('>$abbr'), isTrue,
            reason: '$planet must print as $abbr');
      }
      expect(svg.contains('</svg>'), isTrue);
    });

    testWidgets('SouthIndianChart paints without exceptions',
        (WidgetTester tester) async {
      await tester.pumpWidget(MaterialApp(
        home: Scaffold(body: SouthIndianChart(chart: chart(), size: 300)),
      ));
      expect(find.byType(SouthIndianChart), findsOneWidget);
      expect(tester.takeException(), isNull);
    });
  });

  group('ReportGenerator tests', () {
    test('generateHtml produces complete A4 printable document with all sections', () {
      const client = Client(
        id: 1,
        name: 'आचार्य धीरेन्द्र त्रिपाठी',
        fatherName: 'पं. रामेश्वर त्रिपाठी',
        motherName: 'श्रीमती सरस्वती त्रिपाठी',
        dob: '2026-10-16',
        tob: '15:17:35',
        tzOffset: 5.5,
        placeName: 'सुठालिया, राजगढ़',
        lat: 23.85,
        lon: 77.03,
        createdAt: '2026-10-16T09:47:35Z',
        updatedAt: '2026-10-16T09:47:35Z',
      );

      const profile = AstrologerProfile(
        name: 'पं. उदाहरण ज्योतिषी',
        firmName: 'नवसंगणकः वैदिक अनुसंधान',
        phone: '9876543210',
        email: 'info@navasanganakah.com',
        address: 'सुठालिया, म.प्र.',
        footerNote: '॥ शुभम् भवतु ॥',
      );

      final utc = client.toUtcDateTime();
      final chart = ChartCalculator.computeChart(
        type: ChartType.d1,
        utcTime: utc,
        latitude: client.lat,
        longitude: client.lon,
      );
      final panchang = PanchangEngine.calculatePanchang(
        utcTime: utc,
        latitude: client.lat,
        longitude: client.lon,
      );
      final moonLon = chart.planets['moon']?.nirayanaLon ?? 0.0;
      final dasha = DashaEngine.calculateVimshottari(
        birthDateUtc: utc,
        moonNirayanaLon: moonLon,
      );

      final html = ReportGenerator.generateHtml(
        client: client,
        profile: profile,
        chart: chart,
        panchang: panchang,
        dasha: dasha,
      );

      // Essential A4 and HTML structure
      expect(html.contains('<!DOCTYPE html>'), isTrue);
      expect(html.contains('@page { size: A4 portrait; margin: 12mm 10mm; }'), isTrue);

      // Astrologer and Client details
      expect(html.contains('आचार्य धीरेन्द्र त्रिपाठी'), isTrue);
      expect(html.contains('पं. रामेश्वर त्रिपाठी'), isTrue);
      expect(html.contains('सुठालिया, राजगढ़'), isTrue);
      expect(html.contains('नवसंगणकः वैदिक अनुसंधान'), isTrue);
      expect(html.contains('9876543210'), isTrue);

      // Panchang and SVG chart
      expect(html.contains('class="kundli-svg"'), isTrue);
      expect(html.contains('पंचांग शुद्धि विवरण'), isTrue);

      // The printed report carries both chart traditions.
      expect(html.contains('दक्षिण भारतीय कुण्डली'), isTrue);
      expect(html.contains('class="kundli-svg"'), isTrue);
      expect(html.contains(panchang.tithiName), isTrue);
      expect(html.contains(panchang.nakshatraName), isTrue);

      // Planetary positions table with Gati & Shar
      expect(html.contains('ग्रह स्पष्ट, गति एवं शर स्थिति'), isTrue);
      expect(html.contains('दैनिक गति'), isTrue);
      expect(html.contains('शर (अक्षांश)'), isTrue);
      expect(html.contains('शर गति'), isTrue);
      expect(html.contains('सूर्य'), isTrue);
      expect(html.contains('चन्द्र'), isTrue);
      expect(html.contains('गुरु'), isTrue);

      // Vimshottari dasha
      expect(html.contains('विंशोत्तरी महादशा चक्र'), isTrue);
      expect(html.contains('महादशा'), isTrue);

      // Extended sections: Yogini dasha, Shadbala and Bhava Chalit
      expect(html.contains('योगिनी महादशा चक्र (36 वर्ष)'), isTrue);
      expect(html.contains('जन्म-शेष:'), isTrue);
      // A full 36-year cycle contains all eight Yoginis, so this assertion is
      // independent of the test chart's starting nakshatra.
      expect(html.contains('संकटा'), isTrue);
      expect(html.contains('षड्बल (Shadbala)'), isTrue);
      expect(html.contains('बलवान:'), isTrue);
      expect(html.contains('निर्बल:'), isTrue);
      expect(html.contains('भाव चलित'), isTrue);
      expect(html.contains('चलित भाव'), isTrue);

      // Footer
      expect(html.contains('NASVEN Jyotish Sovereign Offline Engine'), isTrue);
    });

    test('missing birth inputs render explicit notes instead of silent gaps', () {
      const Client client = Client(
        id: 3,
        name: 'अपूर्ण जातक',
        dob: 'अज्ञात',
        tob: 'अज्ञात',
        placeName: 'अज्ञात',
        lat: 23.85,
        lon: 77.03,
        createdAt: '2026-10-16T09:47:35Z',
        updatedAt: '2026-10-16T09:47:35Z',
      );
      final DateTime utc = DateTime.utc(2026, 10, 16, 9, 47, 35);
      final ChartPayload chart = ChartCalculator.computeChart(
        type: ChartType.d1,
        utcTime: utc,
        latitude: client.lat,
        longitude: client.lon,
      );
      final PanchangDetail panchang = PanchangEngine.calculatePanchang(
        utcTime: utc,
        latitude: client.lat,
        longitude: client.lon,
      );
      const DashaTreeResult dasha = DashaTreeResult(
        startingLord: 'चन्द्र',
        balanceYearsAtBirth: 0,
        mahadashas: <MahadashaPeriod>[],
      );

      final String html = ReportGenerator.generateHtml(
        client: client,
        profile: null,
        chart: chart,
        panchang: panchang,
        dasha: dasha,
      );

      // A missing timestamp or Moon longitude must not silently drop a whole
      // section from the printed report.
      expect(html.contains('षड्बल उपलब्ध नहीं'), isTrue);
      expect(html.contains('योगिनी दशा उपलब्ध नहीं'), isTrue);
      expect(html.contains('भाव चलित'), isTrue);
    });

    test('user-entered text is HTML-escaped', () {
      const client = Client(
        id: 2,
        name: 'A & B <script>alert("x")</script>',
        fatherName: 'P <Q>',
        dob: '1995-01-01',
        tob: '12:00:00',
        tzOffset: 5.5,
        placeName: 'X & Y',
        lat: 23.1765,
        lon: 75.7885,
        createdAt: '2026-10-16T09:47:35Z',
        updatedAt: '2026-10-16T09:47:35Z',
      );

      final DateTime utc = client.toUtcDateTime();
      final ChartPayload chart = ChartCalculator.computeChart(
        type: ChartType.d1,
        utcTime: utc,
        latitude: client.lat,
        longitude: client.lon,
      );
      final PanchangDetail panchang = PanchangEngine.calculatePanchang(
        utcTime: utc,
        latitude: client.lat,
        longitude: client.lon,
      );
      final DashaTreeResult dasha = DashaEngine.calculateVimshottari(
        birthDateUtc: utc,
        moonNirayanaLon: chart.planets['moon']!.nirayanaLon,
      );

      final String html = ReportGenerator.generateHtml(
        client: client,
        profile: null,
        chart: chart,
        panchang: panchang,
        dasha: dasha,
      );

      expect(html.contains('<script>'), isFalse);
      expect(html.contains('A &amp; B &lt;script&gt;'), isTrue);
      expect(html.contains('P &lt;Q&gt;'), isTrue);
      expect(html.contains('X &amp; Y'), isTrue);
    });
  });
}
