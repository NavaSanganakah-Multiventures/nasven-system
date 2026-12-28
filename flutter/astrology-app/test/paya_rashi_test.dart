import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:nasven_astrology/models/birth_details.dart';
import 'package:nasven_astrology/models/paya_calculator.dart';
import 'package:nasven_astrology/screens/paya_rashi_screen.dart';

Map<String, dynamic> _body(
  int rashi,
  String rashiName,
  double nirayana, {
  int nakshatra = 1,
  String nakshatraName = 'अश्विनी',
  String swami = 'केतु',
}) =>
    <String, dynamic>{
      'rashi': rashi,
      'rashiName': rashiName,
      'nirayana': nirayana,
      'nakshatra': nakshatra,
      'nakshatraName': nakshatraName,
      'nakshatra_swami': swami,
    };

void main() {
  group('padaFromLongitude', () {
    test('pada boundaries inside a nakshatra', () {
      expect(PayaRashiCalculator.padaFromLongitude(0.01), 1);
      expect(PayaRashiCalculator.padaFromLongitude(3.34), 2);
      expect(PayaRashiCalculator.padaFromLongitude(6.67), 3);
      expect(PayaRashiCalculator.padaFromLongitude(10.01), 4);
      // Just past the nakshatra boundary the pada resets to 1.
      expect(PayaRashiCalculator.padaFromLongitude(13.34), 1);
      // Chitra example used by the widget test below (170 deg -> pada 4).
      expect(PayaRashiCalculator.padaFromLongitude(170), 4);
    });
  });

  group('paya and gandmool tables (offline parity)', () {
    test('spot values match the offline table', () {
      expect(PayaRashiCalculator.payaForNakshatra(1), 'स्वर्ण');
      expect(PayaRashiCalculator.payaForNakshatra(4), 'ताम्र');
      expect(PayaRashiCalculator.payaForNakshatra(14), 'लौह');
      expect(PayaRashiCalculator.payaForNakshatra(27), 'लौह');
      expect(PayaRashiCalculator.payaForNakshatra(0), '—');
      expect(PayaRashiCalculator.payaForNakshatra(28), '—');
    });

    test('every nakshatra has a paya', () {
      for (var n = 1; n <= 27; n++) {
        expect(PayaRashiCalculator.payaForNakshatra(n), isNot('—'),
            reason: 'nakshatra $n');
      }
    });

    test('gandmool set matches offline', () {
      for (final n in const [1, 9, 10, 18, 19, 27]) {
        expect(PayaRashiCalculator.isGandmool(n), isTrue, reason: '$n');
      }
      expect(PayaRashiCalculator.isGandmool(2), isFalse);
      expect(PayaRashiCalculator.isGandmool(14), isFalse);
    });
  });

  group('rashi lords and houses', () {
    test('lords follow backend constants order', () {
      expect(PayaRashiCalculator.rashiLordHindi(1), 'मंगल');
      expect(PayaRashiCalculator.rashiLordHindi(4), 'चंद्र');
      expect(PayaRashiCalculator.rashiLordHindi(5), 'सूर्य');
      expect(PayaRashiCalculator.rashiLordHindi(10), 'शनि');
      expect(PayaRashiCalculator.rashiLordHindi(13), '—');
    });

    test('houseFrom wraps around the zodiac', () {
      expect(PayaRashiCalculator.houseFrom(1, 2), 2);
      expect(PayaRashiCalculator.houseFrom(12, 1), 2);
      expect(PayaRashiCalculator.houseFrom(5, 5), 1);
    });
  });

  group('mangal and kaal sarp', () {
    test('mangal is evaluated from lagna and moon independently', () {
      final info = PayaRashiCalculator.mangal(
        lagnaRashi: 1,
        moonRashi: 4,
        marsRashi: 2,
      );
      expect(info, isNotNull);
      expect(info!.lagnaHouse, 2);
      expect(info.moonHouse, 11);
      expect(info.fromLagna, isTrue);
      expect(info.fromMoon, isFalse);
      expect(info.isDosha, isTrue);
    });

    test('missing mars rashi is unknown, never a negative', () {
      expect(
        PayaRashiCalculator.mangal(lagnaRashi: 1, moonRashi: 1, marsRashi: null),
        isNull,
      );
    });

    test('kaal sarp arc rule and incomplete data', () {
      final complete = PayaRashiCalculator.kaalSarp(const {
        'sun': 90, 'moon': 100, 'mars': 110, 'mercury': 95,
        'jupiter': 120, 'venus': 80, 'saturn': 70,
        'rahu': 0, 'ketu': 180,
      });
      expect(complete.isDataComplete, isTrue);
      expect(complete.isPossible, isTrue);

      final split = PayaRashiCalculator.kaalSarp(const {
        'sun': 90, 'moon': 270, 'mars': 110, 'mercury': 95,
        'jupiter': 120, 'venus': 80, 'saturn': 70,
        'rahu': 0, 'ketu': 180,
      });
      expect(split.isPossible, isFalse);

      final incomplete = PayaRashiCalculator.kaalSarp(const {'sun': 90});
      expect(incomplete.isDataComplete, isFalse);
    });
  });

  testWidgets('PayaRashiScreen shows rashi, paya and dosha sections',
      (tester) async {
    // Tall surface so the whole ListView builds without scrolling (the
    // birth form hosts a dropdown with its own Scrollable, which makes
    // scrollUntilVisible's default scrollable lookup ambiguous).
    tester.view.physicalSize = const Size(800, 3200);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(() {
      tester.view.resetPhysicalSize();
      tester.view.resetDevicePixelRatio();
    });

    const birth = BirthDetails(
      name: 'परीक्षण जातक',
      date: '1995-06-15',
      time: '10:30',
      city: City('Ujjain', 'उज्जैन', 23.1765, 75.7885, 5.5),
    );
    final astro = <String, dynamic>{
      'planets': <String, dynamic>{
        'lagna': _body(4, 'कर्क', 100),
        'sun': _body(6, 'कन्या', 160),
        'moon': _body(5, 'सिंह', 170,
            nakshatra: 14, nakshatraName: 'चित्रा', swami: 'मंगल'),
        'mars': _body(6, 'कन्या', 160),
        'mercury': _body(6, 'कन्या', 165),
        'jupiter': _body(6, 'कन्या', 175),
        'venus': _body(4, 'कर्क', 100),
        'saturn': _body(4, 'कर्क', 90),
        'rahu': _body(1, 'मेष', 0),
        'ketu': _body(7, 'तुला', 180),
      },
    };

    await tester.pumpWidget(
      MaterialApp(
        home: PayaRashiScreen(initialBirth: birth, initialAstro: astro),
      ),
    );
    await tester.pump();

    await tester.pump();

    expect(find.text('पाया / राशि विवरण'), findsOneWidget);
    expect(find.text('राशि / नक्षत्र / पद'), findsOneWidget);
    expect(find.text('चित्रा (नं. 14)'), findsOneWidget);
    expect(find.text('कर्क'), findsWidgets);

    expect(find.text('पाया / मूल (गांडमूल)'), findsOneWidget);
    // 'लौह' appears twice: the summary chip up top and the paya row below.
    expect(find.text('लौह'), findsWidgets);

    expect(find.text('मंगल दोष'), findsOneWidget);
    expect(find.text('काल सर्प दोष'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });
}
