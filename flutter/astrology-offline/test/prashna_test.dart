// Unit & widget tests for PrashnaEngine and PrashnaScreen (तात्कालिक प्रश्न कुण्डली).

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:nasven_astrology_offline/engine/prashna.dart';
import 'package:nasven_astrology_offline/screens/prashna_screen.dart';

const List<String> _bannedCopy = <String>[
  'धारण', 'जप', 'मंत्र', 'दान', 'पूजा', 'गारंटी', 'भविष्यवाणी', 'उपाय',
];

void main() {
  group('PrashnaEngine', () {
    test('computes lagna lord, moon house, hora lord, and 12 houses', () {
      final PrashnaResult res = PrashnaEngine.analyse(
        utcTime: DateTime.utc(2026, 12, 9, 4, 30), // 10:00 IST
        latitude: 23.1765,
        longitude: 75.7885,
      );

      expect(res.chart.houses, hasLength(12));
      expect(res.chart.planets, hasLength(10));
      expect(res.lagnaLordHouse, inInclusiveRange(1, 12));
      expect(res.moonHouse, inInclusiveRange(1, 12));
      expect(res.lagnaLordName.isNotEmpty, isTrue);
      expect(res.horaLord.isNotEmpty, isTrue);
      expect(res.horaLord, isNot('—'));
      expect(res.indicators, isNotEmpty);

      for (final PrashnaIndicator ind in res.indicators) {
        for (final String word in _bannedCopy) {
          expect(ind.title.contains(word), isFalse);
          expect(ind.detail.contains(word), isFalse);
        }
      }
    });

    test('resolves pre-sunrise hora using previous Vedic weekday', () {
      // 02:00 IST = 20:30 UTC on previous day
      final PrashnaResult preSunrise = PrashnaEngine.analyse(
        utcTime: DateTime.utc(2026, 12, 8, 20, 30),
        latitude: 23.1765,
        longitude: 75.7885,
      );
      expect(preSunrise.horaLord, isNot('—'));
      expect(preSunrise.horaLord.isNotEmpty, isTrue);
    });
  });

  group('PrashnaScreen', () {
    testWidgets('renders chart, indicators, and 7-tab kundli button cleanly',
        (WidgetTester tester) async {
      await tester.pumpWidget(const MaterialApp(home: PrashnaScreen()));
      await tester.pump();

      expect(find.text('प्रश्न कुण्डली (तात्कालिक)'), findsOneWidget);
      expect(find.text('तात्कालिक प्रश्न लग्न चक्र'), findsOneWidget);
      await tester.scrollUntilVisible(find.text('प्रश्न विचार संकेत'), 200);
      expect(find.text('प्रश्न विचार संकेत'), findsOneWidget);
      await tester.scrollUntilVisible(
        find.text('पूर्ण 7-टैब कुण्डली एवं PDF खोलें'),
        200,
      );
      expect(find.text('पूर्ण 7-टैब कुण्डली एवं PDF खोलें'), findsOneWidget);
      expect(tester.takeException(), isNull);
    });
  });
}
