// Unit tests for the KP sub-lord / prati sub-lord engine.
// NASVEN Jyotish Offline. Pure Dart.

import 'package:flutter_test/flutter_test.dart';
import 'package:nasven_astrology_offline/engine/constants.dart';
import 'package:nasven_astrology_offline/engine/kp_sublord.dart';

void main() {
  group('KP sub-lord basics', () {
    test('0° Aries opens Ashwini with Ketu at every level', () {
      final KpSublord kp = KpSublord.forLongitude(0);
      expect(kp.nakshatra, 1);
      expect(kp.nakshatraName, 'अश्विनी');
      expect(kp.pada, 1);
      expect(kp.nakshatraLord, 'केतु');
      expect(kp.subLord, 'केतु');
      expect(kp.pratiLord, 'केतु');
      expect(kp.subLordStart, closeTo(0, 1e-9));
      expect(kp.subLordEnd, closeTo(degPerNakshatra * 7 / 120, 1e-9));
    });

    test('pada boundaries advance 1..4 then the next nakshatra', () {
      expect(KpSublord.forLongitude(0).pada, 1);
      expect(KpSublord.forLongitude(degPerPada * 1.01).pada, 2);
      expect(KpSublord.forLongitude(degPerPada * 2.01).pada, 3);
      expect(KpSublord.forLongitude(degPerPada * 3.01).pada, 4);
      expect(KpSublord.forLongitude(degPerNakshatra).nakshatra, 2);
      expect(KpSublord.forLongitude(degPerNakshatra).nakshatraLord, 'शुक्र');
    });

    test('the first sub is the star lord, then Venus at 7/120', () {
      const double ketuEnd = degPerNakshatra * 7 / 120;
      expect(KpSublord.forLongitude(ketuEnd * 0.5).subLord, 'केतु');
      expect(KpSublord.forLongitude(ketuEnd * 1.01).subLord, 'शुक्र');
    });

    test('prati lord is the sub lord at the start of every sub', () {
      // Walk the nine sub boundaries of Ashwini and check each opening.
      double cursor = 0;
      for (int k = 0; k < 9; k++) {
        final int lordIndex = k % 9;
        final KpSublord kp = KpSublord.forLongitude(cursor + 1e-6);
        expect(kp.subLord, nakshatraLordsHindi[lordIndex],
            reason: 'sub $k must open with its lord');
        expect(kp.pratiLord, nakshatraLordsHindi[lordIndex],
            reason: 'prati $k must open with the sub lord');
        cursor += degPerNakshatra * vimshottariYears[lordIndex] /
            vimshottariTotalYears;
      }
      expect(cursor, closeTo(degPerNakshatra, 1e-9));
    });
  });

  group('KP nested division', () {
    test('10° Aries lands in Saturn sub and Ketu prati', () {
      final KpSublord kp = KpSublord.forLongitude(10);
      expect(kp.subLord, 'शनि');
      expect(kp.pratiLord, 'केतु');
      expect(kp.pratiLordStart, greaterThanOrEqualTo(kp.subLordStart));
      expect(kp.pratiLordEnd, lessThanOrEqualTo(kp.subLordEnd));
      expect(kp.subLordFraction, inInclusiveRange(0.0, 1.0));
    });

    test('every star opens with its own Vimshottari lord', () {
      for (int i = 0; i < 27; i++) {
        final double lon = i * degPerNakshatra + 1e-6;
        final KpSublord kp = KpSublord.forLongitude(lon);
        final String expected = nakshatraLordsHindi[i % 9];
        expect(kp.nakshatra, i + 1);
        expect(kp.nakshatraLord, expected);
        expect(kp.subLord, expected, reason: 'star $i sub-lord');
        expect(kp.pratiLord, expected, reason: 'star $i prati-lord');
      }
    });

    test('sub spans tile the star without gaps', () {
      double previousEnd = 0;
      for (int i = 0; i < 27; i++) {
        final double starStart = i * degPerNakshatra;
        double cursor = starStart;
        for (int k = 0; k < 9; k++) {
          final KpSublord kp = KpSublord.forLongitude(cursor + 1e-6);
          expect(kp.subLordStart, closeTo(previousEnd, 1e-9));
          expect(kp.subLordStart, greaterThanOrEqualTo(starStart - 1e-9));
          previousEnd = kp.subLordEnd;
          cursor = kp.subLordEnd;
        }
      }
      expect(previousEnd, closeTo(360, 1e-9));
    });
  });

  group('KP normalisation', () {
    test('wraps negative and full-turn longitudes', () {
      expect(KpSublord.forLongitude(-1).longitude, closeTo(359, 1e-9));
      expect(KpSublord.forLongitude(360).nakshatra, 1);
      expect(KpSublord.forLongitude(720.5).longitude, closeTo(0.5, 1e-9));
      expect(KpSublord.forLongitude(-0.5).longitude, closeTo(359.5, 1e-9));
    });

    test('359° falls in Revati with Mercury', () {
      final KpSublord kp = KpSublord.forLongitude(359);
      expect(kp.nakshatra, 27);
      expect(kp.nakshatraName, 'रेवती');
      expect(kp.nakshatraLord, 'बुध');
      expect(kp.subLordSpan, contains('°'));
    });
  });
}
