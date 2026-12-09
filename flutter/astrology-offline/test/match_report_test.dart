// Unit and widget tests for Ashtakoota Gun Milan HTML report & MatchResultView.

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:nasven_astrology_offline/data/app_database.dart';
import 'package:nasven_astrology_offline/data/client.dart';
import 'package:nasven_astrology_offline/engine/chart_calculator.dart';
import 'package:nasven_astrology_offline/engine/constants.dart';
import 'package:nasven_astrology_offline/engine/ephemeris.dart';
import 'package:nasven_astrology_offline/engine/gun_milan.dart';
import 'package:nasven_astrology_offline/report/match_report_generator.dart';
import 'package:nasven_astrology_offline/widgets/match_partner_card.dart';
import 'package:nasven_astrology_offline/widgets/match_result_view.dart';

Client _partner(int id, String name, String dob) => Client(
      id: id,
      name: name,
      dob: dob,
      tob: '09:30:00',
      placeName: 'उज्जैन',
      lat: 23.1765,
      lon: 75.7885,
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    );

void main() {
  test('MatchReportGenerator generates escaped A4 HTML with both charts and 8 kootas', () {
    final Client boy = _partner(1, 'राघव <test>', '1994-05-12');
    final Client girl = _partner(2, 'सीता शर्मा', '1996-08-21');
    final ChartPayload boyChart = ChartCalculator.computeChart(
      type: ChartType.d1,
      utcTime: boy.toUtcDateTime(),
      latitude: boy.lat,
      longitude: boy.lon,
    );
    final ChartPayload girlChart = ChartCalculator.computeChart(
      type: ChartType.d1,
      utcTime: girl.toUtcDateTime(),
      latitude: girl.lat,
      longitude: girl.lon,
    );
    final GunMilanResult result = GunMilanEngine.calculate(
      boyMoon: boyChart.planets['moon']!,
      girlMoon: girlChart.planets['moon']!,
      boyMars: boyChart.planets['mars']!,
      girlMars: girlChart.planets['mars']!,
      boyLagna: boyChart.planets['lagna'],
      girlLagna: girlChart.planets['lagna'],
      boyVenus: boyChart.planets['venus'],
      girlVenus: girlChart.planets['venus'],
      boyJupiter: boyChart.planets['jupiter'],
      girlJupiter: girlChart.planets['jupiter'],
    );
    final String panchadha = GunMilanEngine.panchadhaLabel(boyChart, girlChart);
    const AstrologerProfile profile = AstrologerProfile(
      name: 'आचार्य धीरेंद्र त्रिपाठी',
      firmName: 'NASVEN वैदिक संस्थान',
    );

    final String html = MatchReportGenerator.generateHtml(
      boy: boy,
      girl: girl,
      boyChart: boyChart,
      girlChart: girlChart,
      result: result,
      profile: profile,
      panchadha: panchadha,
    );

    expect(html.contains('<!DOCTYPE html>'), isTrue);
    expect(html.contains('राघव &lt;test&gt;'), isTrue);
    expect(html.contains('<test>'), isFalse);
    expect(html.contains('सीता शर्मा'), isTrue);
    expect(html.contains('NASVEN वैदिक संस्थान'), isTrue);
    expect('class="kundli-svg"'.allMatches(html).length, 2);
    expect(html.contains('अष्टकूट गुण मिलान सारणी'), isTrue);
    expect(html.contains('मंगल दोष विचार'), isTrue);
    for (final KootaScore k in result.kootas) {
      expect(html.contains(k.name), isTrue);
    }
    if (panchadha.isNotEmpty) {
      expect(html.contains(panchadha), isTrue);
    }
  });

  testWidgets('MatchResultView shows print report action and invokes callback',
      (WidgetTester tester) async {
    bool tapped = false;
    const GunMilanResult sample = GunMilanResult(
      kootas: <KootaScore>[
        KootaScore(name: 'वर्ण', got: 1, max: 1, detail: 'समान वर्ण'),
      ],
      total: 24.5,
      maxTotal: 36,
      verdict: 'उत्तम मिलान',
      mangalDoshaBoy: false,
      mangalDoshaGirl: false,
    );

    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: SingleChildScrollView(
            child: MatchResultView(
              result: sample,
              panchadha: 'मित्र',
              onPrintReport: () => tapped = true,
            ),
          ),
        ),
      ),
    );
    await tester.pump();

    expect(find.text('24.5 / 36 गुण'), findsOneWidget);
    expect(find.text('प्रिंट / PDF मिलान रिपोर्ट'), findsOneWidget);
    await tester.tap(find.text('प्रिंट / PDF मिलान रिपोर्ट'));
    expect(tapped, isTrue);
    expect(tester.takeException(), isNull);
  });

  test('MatchReportGenerator escapes panchadha and mangal detail strings cleanly', () {
    final Client boy = _partner(1, 'वर', '1994-05-12');
    final Client girl = _partner(2, 'वधू', '1996-08-21');
    final ChartPayload boyChart = ChartCalculator.computeChart(
      type: ChartType.d1,
      utcTime: boy.toUtcDateTime(),
      latitude: boy.lat,
      longitude: boy.lon,
    );
    final ChartPayload girlChart = ChartCalculator.computeChart(
      type: ChartType.d1,
      utcTime: girl.toUtcDateTime(),
      latitude: girl.lat,
      longitude: girl.lon,
    );
    const GunMilanResult synthetic = GunMilanResult(
      kootas: <KootaScore>[
        KootaScore(name: 'ग्रह मैत्री', got: 4, max: 5, detail: 'मैत्री <ok>'),
      ],
      total: 24,
      maxTotal: 36,
      verdict: 'उत्तम <v>',
      mangalDoshaBoy: true,
      mangalDoshaGirl: true,
      mangalBoyDetail: '<script>boy</script>',
      mangalGirlDetail: '<img src=x>',
    );

    final String html = MatchReportGenerator.generateHtml(
      boy: boy,
      girl: girl,
      boyChart: boyChart,
      girlChart: girlChart,
      result: synthetic,
      profile: null,
      panchadha: '<b>अधिमित्र</b>',
    );

    expect(html.contains('<script>boy</script>'), isFalse);
    expect(html.contains('&lt;script&gt;boy&lt;/script&gt;'), isTrue);
    expect(html.contains('<img src=x>'), isFalse);
    expect(html.contains('&lt;img src=x&gt;'), isTrue);
    expect(html.contains('<b>अधिमित्र</b>'), isFalse);
    expect(html.contains('&lt;b&gt;अधिमित्र&lt;/b&gt;'), isTrue);
    expect(html.contains('मैत्री &lt;ok&gt;'), isTrue);
  });

  testWidgets('MatchPartnerCard handles missing moon planet gracefully',
      (WidgetTester tester) async {
    final Client boy = _partner(1, 'वर', '1994-05-12');
    final Map<int, HouseDetail> houses = <int, HouseDetail>{
      for (int h = 1; h <= 12; h++)
        h: HouseDetail(
          houseNum: h,
          rashi: h,
          rashiName: rashiNamesHindi[h - 1],
          planets: const <String>[],
        ),
    };
    final ChartPayload emptyMoonChart = ChartPayload(
      chartType: 'd1',
      engineVersion: engineVersion,
      computedAt: '2026-12-09T00:00:00Z',
      lagnaRashi: 1,
      planets: const <String, PlanetPosition>{},
      houses: houses,
    );

    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: MatchPartnerCard(
            label: 'वर',
            client: boy,
            chart: emptyMoonChart,
          ),
        ),
      ),
    );
    await tester.pump();

    expect(find.text('वर: वर'), findsOneWidget);
    expect(find.text('चन्द्र स्थिति अनुपलब्ध'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('MatchPartnerPicker renders placeholder and selected client',
      (WidgetTester tester) async {
    final Client boy = _partner(1, 'राघव', '1994-05-12');

    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: Column(
            children: <Widget>[
              MatchPartnerPicker(
                label: 'वर (Boy)',
                value: null,
                clients: <Client>[boy],
                onChanged: (_) {},
              ),
              MatchPartnerPicker(
                label: 'वधू (Girl)',
                value: boy,
                clients: <Client>[boy],
                onChanged: (_) {},
              ),
            ],
          ),
        ),
      ),
    );
    await tester.pump();

    expect(find.text('जातक चुनें'), findsOneWidget);
    expect(find.text('वर (Boy)'), findsOneWidget);
    expect(find.text('राघव'), findsOneWidget);
    expect(find.text('वधू (Girl) · 1994-05-12 · उज्जैन'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });
}
