// Unit tests for the ताराबल / चन्द्रबल engine and its Gochar integration.

import 'package:flutter_test/flutter_test.dart';
import 'package:nasven_astrology_offline/engine/chart_calculator.dart';
import 'package:nasven_astrology_offline/engine/tarabal_chandrabal.dart';

ChartPayload _chart(DateTime utc) => ChartCalculator.computeChart(
      type: ChartType.d1,
      utcTime: utc,
      latitude: 23.85,
      longitude: 77.03,
    );

void main() {
  group('tara cycle', () {
    test('counts inclusively from the natal nakshatra and wraps after nine', () {
      expect(
        TarabalChandrabalEngine.taraNumberFor(
          natalNakshatra: 4,
          transitNakshatra: 4,
        ),
        1,
      );
      expect(
        TarabalChandrabalEngine.taraNumberFor(
          natalNakshatra: 4,
          transitNakshatra: 5,
        ),
        2,
      );
      expect(
        TarabalChandrabalEngine.taraNumberFor(
          natalNakshatra: 4,
          transitNakshatra: 12,
        ),
        9,
      );
      expect(
        TarabalChandrabalEngine.taraNumberFor(
          natalNakshatra: 4,
          transitNakshatra: 13,
        ),
        1,
      );
      // Wraps across the 27-nakshatra boundary.
      expect(
        TarabalChandrabalEngine.taraNumberFor(
          natalNakshatra: 25,
          transitNakshatra: 2,
        ),
        5,
      );
    });

    test('names and auspiciousness follow the tara-chakra', () {
      expect(TarabalChandrabalEngine.taraNameFor(1), 'जन्म');
      expect(TarabalChandrabalEngine.taraNameFor(2), 'सम्पत्');
      expect(TarabalChandrabalEngine.taraNameFor(9), 'अति-मित्र');

      expect(TarabalChandrabalEngine.isTaraAuspicious(1), isNull);
      for (final int tara in <int>[2, 4, 6, 8, 9]) {
        expect(TarabalChandrabalEngine.isTaraAuspicious(tara), isTrue,
            reason: 'tara $tara is शुभ');
      }
      for (final int tara in <int>[3, 5, 7]) {
        expect(TarabalChandrabalEngine.isTaraAuspicious(tara), isFalse,
            reason: 'tara $tara is अशुभ');
      }
    });
  });

  group('chandra bala', () {
    test('house counts from the natal Moon rashi and wraps', () {
      expect(
        TarabalChandrabalEngine.chandraHouseFor(
          natalRashi: 5,
          transitRashi: 5,
        ),
        1,
      );
      expect(
        TarabalChandrabalEngine.chandraHouseFor(
          natalRashi: 5,
          transitRashi: 6,
        ),
        2,
      );
      expect(
        TarabalChandrabalEngine.chandraHouseFor(
          natalRashi: 1,
          transitRashi: 12,
        ),
        12,
      );
    });

    test('category follows the classical strong and weak houses', () {
      for (final int house in <int>[1, 3, 6, 7, 10, 11]) {
        expect(TarabalChandrabalEngine.chandraCategoryFor(house), 'बलवान',
            reason: 'house $house is strong');
      }
      for (final int house in <int>[4, 8, 12]) {
        expect(TarabalChandrabalEngine.chandraCategoryFor(house), 'निर्बल',
            reason: 'house $house is weak');
      }
      for (final int house in <int>[2, 5, 9]) {
        expect(TarabalChandrabalEngine.chandraCategoryFor(house), 'मध्यम',
            reason: 'house $house is middling');
      }
    });
  });

  group('engine', () {
    final DateTime natalUtc = DateTime.utc(2026, 10, 16, 9, 47, 35);
    final DateTime transitUtc = DateTime.utc(2026, 12, 9, 9, 0, 0);

    test('reads both strengths from the natal and transiting Moon', () {
      final ChartPayload natal = _chart(natalUtc);
      final ChartPayload transit = _chart(transitUtc);
      final TarabalChandrabalResult result =
          TarabalChandrabalEngine.calculate(natal: natal, transit: transit);

      final natalMoon = natal.planets['moon']!;
      final transitMoon = transit.planets['moon']!;
      final int tara = TarabalChandrabalEngine.taraNumberFor(
        natalNakshatra: natalMoon.nakshatra,
        transitNakshatra: transitMoon.nakshatra,
      );
      final int house = TarabalChandrabalEngine.chandraHouseFor(
        natalRashi: natalMoon.rashi,
        transitRashi: transitMoon.rashi,
      );

      expect(result.tarabal, isNotNull);
      expect(result.tarabal!.natalNakshatra, natalMoon.nakshatraName);
      expect(result.tarabal!.transitNakshatra, transitMoon.nakshatraName);
      expect(result.tarabal!.taraNumber, tara);
      expect(result.tarabal!.taraName,
          TarabalChandrabalEngine.taraNameFor(tara));
      expect(result.tarabal!.auspicious,
          TarabalChandrabalEngine.isTaraAuspicious(tara));
      expect(result.tarabal!.detail, contains('तारा'));

      expect(result.chandrabal, isNotNull);
      expect(result.chandrabal!.houseFromNatalMoon, house);
      expect(result.chandrabal!.category,
          TarabalChandrabalEngine.chandraCategoryFor(house));
      expect(result.chandrabal!.detail, contains('भाव'));
    });
  });
}
