// Regression tests for birth-time parsing, invalid-date crash guards, and
// Settings copy compliance (Rule 20).

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:nasven_astrology_offline/data/client.dart';
import 'package:nasven_astrology_offline/engine/chart_calculator.dart';
import 'package:nasven_astrology_offline/engine/sun_time_utils.dart';
import 'package:nasven_astrology_offline/screens/analysis/analysis_screen.dart';
import 'package:nasven_astrology_offline/screens/natal_gochar_screen.dart';
import 'package:nasven_astrology_offline/screens/settings_screen.dart';

Client _client({String dob = '1995-10-24', String tob = '10:30:00'}) => Client(
      id: 1,
      name: 'परीक्षण जातक',
      dob: dob,
      tob: tob,
      placeName: 'उज्जैन',
      lat: 23.1765,
      lon: 75.7885,
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    );

void main() {
  group('isBirthBetweenSunTimes', () {
    test('compares numeric minutes rather than raw strings', () {
      expect(isBirthBetweenSunTimes('08:30:00', '6:15', '18:10'), isTrue);
      expect(isBirthBetweenSunTimes('06:15:00', '06:15', '18:10'), isTrue);
      expect(isBirthBetweenSunTimes('06:14:59', '06:15', '18:10'), isFalse);
      expect(isBirthBetweenSunTimes('18:10:00', '06:15', '18:10'), isFalse);
    });

    test('returns null when sunrise or sunset is missing or unparseable', () {
      expect(isBirthBetweenSunTimes('10:00:00', '--:--', '18:00'), isNull);
      expect(isBirthBetweenSunTimes('10:00:00', '06:00', '—'), isNull);
      expect(isBirthBetweenSunTimes('bad', '06:00', '18:00'), isNull);
    });
  });

  group('Malformed client birth-data guards', () {
    testWidgets('NatalGocharScreen renders error message instead of throwing',
        (WidgetTester tester) async {
      await tester.pumpWidget(
        MaterialApp(
          home: NatalGocharScreen(client: _client(dob: 'not-a-date')),
        ),
      );
      await tester.pump();

      expect(
        find.text('जन्म तिथि या समय अमान्य है — कृपया जातक का विवरण सुधारें।'),
        findsOneWidget,
      );
      expect(tester.takeException(), isNull);
    });

    testWidgets('AnalysisScreen guards invalid birth date on Shadbala & Varshaphal',
        (WidgetTester tester) async {
      final Client bad = _client(dob: 'invalid', tob: 'bad');
      final ChartPayload d1 = ChartCalculator.computeChart(
        type: ChartType.d1,
        utcTime: DateTime.utc(2026, 1, 1, 6, 0),
        latitude: 23.1765,
        longitude: 75.7885,
      );

      await tester.pumpWidget(
        MaterialApp(home: AnalysisScreen(client: bad, d1: d1)),
      );
      await tester.pump();

      await tester.tap(find.text('षड्बल'));
      await tester.pumpAndSettle();
      expect(
        find.text('जन्म तिथि या समय अमान्य है — कृपया जातक का विवरण सुधारें।'),
        findsOneWidget,
      );

      await tester.pageBack();
      await tester.pumpAndSettle();

      await tester.scrollUntilVisible(find.text('वर्षफल'), 200);
      await tester.tap(find.text('वर्षफल'));
      await tester.pumpAndSettle();
      expect(
        find.text('जन्म तिथि या समय अमान्य है — कृपया जातक का विवरण सुधारें।'),
        findsOneWidget,
      );
      expect(tester.takeException(), isNull);
    });
  });

  group('SettingsScreen copy compliance', () {
    testWidgets('About card lists ग्रह परिचय and omits retired उपाय copy',
        (WidgetTester tester) async {
      await tester.pumpWidget(const MaterialApp(home: SettingsScreen()));
      await tester.pump();

      await tester.scrollUntilVisible(find.text('NASVEN ज्योतिष (ऑफ़लाइन)'), 200);
      await tester.pump();

      expect(find.textContaining('ग्रह परिचय सहित'), findsOneWidget);
      expect(find.textContaining('उपाय'), findsNothing);
      expect(tester.takeException(), isNull);
    });
  });
}
