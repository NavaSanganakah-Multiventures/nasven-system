// Ashtakoota: varna, vashya, tara, graha maitri and mangal dosha.

import 'package:flutter_test/flutter_test.dart';
import 'package:nasven_astrology_offline/engine/chart_calculator.dart';
import 'package:nasven_astrology_offline/engine/constants.dart';
import 'package:nasven_astrology_offline/engine/ephemeris.dart';
import 'package:nasven_astrology_offline/engine/gun_milan.dart';

PlanetPosition _inRashi(String id, String name, int rashi) =>
    PlanetPosition.fromLongitude(
      id: id,
      nameHindi: name,
      nirayanaLon: (rashi - 1) * degPerRashi + 5,
    );

PlanetPosition _inNakshatra(String id, String name, int nakshatra) =>
    PlanetPosition.fromLongitude(
      id: id,
      nameHindi: name,
      nirayanaLon: (nakshatra - 1) * degPerNakshatra + 5,
    );

GunMilanResult _match(PlanetPosition boyMoon, PlanetPosition girlMoon) =>
    GunMilanEngine.calculate(
      boyMoon: boyMoon,
      girlMoon: girlMoon,
      boyMars: _inRashi('mars', 'मंगल', 1),
      girlMars: _inRashi('mars', 'मंगल', 7),
    );

double _koota(GunMilanResult result, String name) =>
    result.kootas.firstWhere((KootaScore k) => k.name == name).got;

String _detail(GunMilanResult result, String name) =>
    result.kootas.firstWhere((KootaScore k) => k.name == name).detail;

PlanetPosition _atLon(String id, String name, double lon) =>
    PlanetPosition.fromLongitude(id: id, nameHindi: name, nirayanaLon: lon);

void main() {
  group('Varna', () {
    test('follows the classical element grouping', () {
      expect(GunMilanEngine.varnaName(1), 'क्षत्रिय'); // Aries, fire
      expect(GunMilanEngine.varnaName(2), 'वैश्य'); // Taurus, earth
      expect(GunMilanEngine.varnaName(3), 'शूद्र'); // Gemini, air
      expect(GunMilanEngine.varnaName(4), 'ब्राह्मण'); // Cancer, water
      expect(GunMilanEngine.varnaName(8), 'ब्राह्मण'); // Scorpio, water
      expect(GunMilanEngine.varnaName(9), 'क्षत्रिय'); // Sagittarius, fire
      expect(GunMilanEngine.varnaName(10), 'वैश्य'); // Capricorn, earth
      expect(GunMilanEngine.varnaName(11), 'शूद्र'); // Aquarius, air
      expect(GunMilanEngine.varnaName(12), 'ब्राह्मण'); // Pisces, water
    });
  });

  group('Vashya', () {
    test('same group is full, manushya with chatushpada/jalachara is one', () {
      expect(
          _koota(
              _match(
                  _inRashi('moon', 'चन्द्र', 1), _inRashi('moon', 'चन्द्र', 2)),
              'वश्य'),
          2);
      expect(
          _koota(
              _match(
                  _inRashi('moon', 'चन्द्र', 1), _inRashi('moon', 'चन्द्र', 3)),
              'वश्य'),
          1);
      expect(
          _koota(
              _match(
                  _inRashi('moon', 'चन्द्र', 1), _inRashi('moon', 'चन्द्र', 5)),
              'वश्य'),
          0.5,
          reason: 'chatushpada-vanachara scores a half point (book matrix)');
      expect(
          _koota(
              _match(
                  _inRashi('moon', 'चन्द्र', 1), _inRashi('moon', 'चन्द्र', 4)),
              'वश्य'),
          1,
          reason: 'chatushpada-jalachara scores one (book matrix)');
    });
  });

  group('Vashya from nakshatra pada (avakahada chakra)', () {
    test('boundary nakshatras follow the printed pada split', () {
      expect(GunMilanEngine.vashyaNameForNakshatraPada(5, 2), 'चतुष्पद');
      expect(GunMilanEngine.vashyaNameForNakshatraPada(5, 3), 'मनुष्य');
      expect(GunMilanEngine.vashyaNameForNakshatraPada(7, 4), 'जलचर');
      expect(GunMilanEngine.vashyaNameForNakshatraPada(12, 1), 'वनचर');
      expect(GunMilanEngine.vashyaNameForNakshatraPada(12, 2), 'मनुष्य');
      expect(GunMilanEngine.vashyaNameForNakshatraPada(16, 4), 'कीट');
      expect(GunMilanEngine.vashyaNameForNakshatraPada(19, 4), 'मनुष्य');
      expect(GunMilanEngine.vashyaNameForNakshatraPada(20, 1), 'मनुष्य');
      expect(GunMilanEngine.vashyaNameForNakshatraPada(20, 2), 'चतुष्पद');
      expect(GunMilanEngine.vashyaNameForNakshatraPada(22, 1), 'चतुष्पद');
      expect(GunMilanEngine.vashyaNameForNakshatraPada(22, 2), 'जलचर');
      expect(GunMilanEngine.vashyaNameForNakshatraPada(23, 2), 'जलचर');
      expect(GunMilanEngine.vashyaNameForNakshatraPada(23, 3), 'मनुष्य');
      expect(GunMilanEngine.vashyaNameForNakshatraPada(25, 1), 'मनुष्य');
      expect(GunMilanEngine.vashyaNameForNakshatraPada(25, 4), 'जलचर');
    });

    test('whole nakshatra keeps one class', () {
      for (int pada = 1; pada <= 4; pada++) {
        expect(GunMilanEngine.vashyaNameForNakshatraPada(1, pada), 'चतुष्पद');
        expect(GunMilanEngine.vashyaNameForNakshatraPada(10, pada), 'वनचर');
        expect(GunMilanEngine.vashyaNameForNakshatraPada(18, pada), 'कीट');
        expect(GunMilanEngine.vashyaNameForNakshatraPada(27, pada), 'जलचर');
      }
    });
  });

  group('Gana', () {
    test('standard nakshatra mapping', () {
      expect(GunMilanEngine.ganaNameForNakshatra(1), 'देव'); // Ashwini
      expect(GunMilanEngine.ganaNameForNakshatra(6), 'मनुष्य'); // Ardra
      expect(GunMilanEngine.ganaNameForNakshatra(9), 'राक्षस'); // Ashlesha
      expect(GunMilanEngine.ganaNameForNakshatra(15), 'देव'); // Swati
      expect(GunMilanEngine.ganaNameForNakshatra(16), 'राक्षस'); // Vishakha
      expect(GunMilanEngine.ganaNameForNakshatra(19), 'राक्षस'); // Mula
      expect(GunMilanEngine.ganaNameForNakshatra(22), 'देव'); // Shravana
      expect(GunMilanEngine.ganaNameForNakshatra(23), 'राक्षस'); // Dhanishta
      expect(GunMilanEngine.ganaNameForNakshatra(27), 'देव'); // Revati
    });

    test('same gana is six, Deva-Manushya five, Rakshasa zero', () {
      expect(_koota(_match(_inNakshatra('moon', 'चन्द्र', 1), _inNakshatra('moon', 'चन्द्र', 1)), 'गण'), 6);
      expect(_koota(_match(_inNakshatra('moon', 'चन्द्र', 2), _inNakshatra('moon', 'चन्द्र', 1)), 'गण'), 5);
      expect(_koota(_match(_inNakshatra('moon', 'चन्द्र', 3), _inNakshatra('moon', 'चन्द्र', 1)), 'गण'), 0);
    });

    test('Manushya-Rakshasa scores one (the missing point)', () {
      // Bharani (2, Manushya) with Krittika (3, Rakshasa), both directions.
      expect(_koota(_match(_inNakshatra('moon', 'चन्द्र', 2), _inNakshatra('moon', 'चन्द्र', 3)), 'गण'), 1);
      expect(_koota(_match(_inNakshatra('moon', 'चन्द्र', 3), _inNakshatra('moon', 'चन्द्र', 2)), 'गण'), 1);
    });
  });

  group('Yoni', () {
    test('standard nakshatra mapping', () {
      expect(GunMilanEngine.yoniNameForNakshatra(1), 'अश्व'); // Ashwini
      expect(GunMilanEngine.yoniNameForNakshatra(4), 'सर्प'); // Rohini
      expect(GunMilanEngine.yoniNameForNakshatra(5), 'सर्प'); // Mrigashira
      expect(GunMilanEngine.yoniNameForNakshatra(8), 'मेष'); // Pushya
      expect(GunMilanEngine.yoniNameForNakshatra(9), 'मार्जार'); // Ashlesha
      expect(GunMilanEngine.yoniNameForNakshatra(13), 'महिष'); // Hasta
      expect(GunMilanEngine.yoniNameForNakshatra(14), 'व्याघ्र'); // Chitra
      expect(GunMilanEngine.yoniNameForNakshatra(21), 'नकुल'); // U.Ashadha
      expect(GunMilanEngine.yoniNameForNakshatra(23), 'सिंह'); // Dhanishta
      expect(GunMilanEngine.yoniNameForNakshatra(24), 'अश्व'); // Shatabhisha
      expect(GunMilanEngine.yoniNameForNakshatra(27), 'गज'); // Revati
    });

    test('Shwana-Mriga are sworn enemies (zero) and Horse-Serpent friends (three)', () {
      // Ardra (6, dog) with Anuradha (17, deer): enemy pair.
      expect(_koota(_match(_inNakshatra('moon', 'चन्द्र', 6), _inNakshatra('moon', 'चन्द्र', 17)), 'योनि'), 0);
      // Ashwini (1, horse) with Rohini (4, serpent): friendly pair.
      expect(_koota(_match(_inNakshatra('moon', 'चन्द्र', 1), _inNakshatra('moon', 'चन्द्र', 4)), 'योनि'), 3);
    });

    test('nadi follows the six-nakshatra cycle', () {
      double nadiScore(int boyNak, int girlNak) =>
          _koota(_match(_inNakshatra('moon', 'चन्द्र', boyNak), _inNakshatra('moon', 'चन्द्र', girlNak)), 'नाड़ी');
      // Hasta (13) is Adi like Ashwini (1): same nadi, zero.
      expect(nadiScore(13, 1), 0);
      // Hasta (Adi) with Bharani (2, Madhya): full points.
      expect(nadiScore(13, 2), 8);
      // Revati (27) is Antya like Krittika (3): zero.
      expect(nadiScore(27, 3), 0);
      // Swati (15) is Antya, not Adi: zero with Revati, full with Hasta.
      expect(nadiScore(15, 27), 0);
      expect(nadiScore(15, 13), 8);
    });

    test('same yoni is four and an enemy pair is zero', () {
      expect(_koota(_match(_inNakshatra('moon', 'चन्द्र', 1), _inNakshatra('moon', 'चन्द्र', 24)), 'योनि'), 4);
      expect(_koota(_match(_inNakshatra('moon', 'चन्द्र', 1), _inNakshatra('moon', 'चन्द्र', 13)), 'योनि'), 0);
    });
  });

  group('Tara', () {
    test('same nakshatra (Janma tara) counts good both ways: full 3', () {
      final result = _match(
        _inNakshatra('moon', 'चन्द्र', 1),
        _inNakshatra('moon', 'चन्द्र', 1),
      );
      expect(_koota(result, 'तारा'), 3);
    });

    test('Ashwini girl to Bharani boy is auspicious both ways', () {
      final result = _match(
        _inNakshatra('moon', 'चन्द्र', 2), // boy Bharani
        _inNakshatra('moon', 'चन्द्र', 1), // girl Ashwini
      );
      expect(_koota(result, 'तारा'), 3);
    });

    test('Ashwini girl to Krittika boy has one bad tara', () {
      final result = _match(
        _inNakshatra('moon', 'चन्द्र', 3), // boy Krittika
        _inNakshatra('moon', 'चन्द्र', 1), // girl Ashwini
      );
      expect(_koota(result, 'तारा'), 1.5,
          reason: 'one Vipat direction (3) out of two good directions');
    });
  });

  group('Graha Maitri', () {
    test('same lord and mutual friends get five', () {
      expect(
          _koota(
              _match(
                  _inRashi('moon', 'चन्द्र', 1), _inRashi('moon', 'चन्द्र', 1)),
              'ग्रह मैत्री'),
          5);
      expect(
          _koota(
              _match(
                  _inRashi('moon', 'चन्द्र', 1), _inRashi('moon', 'चन्द्र', 5)),
              'ग्रह मैत्री'),
          5);
      expect(
          _koota(
              _match(
                  _inRashi('moon', 'चन्द्र', 1), _inRashi('moon', 'चन्द्र', 9)),
              'ग्रह मैत्री'),
          5);
    });

    test('one friend and one neutral gets four', () {
      expect(
          _koota(
              _match(
                  _inRashi('moon', 'चन्द्र', 1), _inRashi('moon', 'चन्द्र', 4)),
              'ग्रह मैत्री'),
          4);
    });

    test('both neutral gets three', () {
      expect(
          _koota(
              _match(
                  _inRashi('moon', 'चन्द्र', 1), _inRashi('moon', 'चन्द्र', 2)),
              'ग्रह मैत्री'),
          3);
      expect(
          _koota(
              _match(
                  _inRashi('moon', 'चन्द्र', 1), _inRashi('moon', 'चन्द्र', 7)),
              'ग्रह मैत्री'),
          3);
    });

    test('an enemy relation never gets more than one', () {
      expect(
          _koota(
              _match(
                  _inRashi('moon', 'चन्द्र', 1), _inRashi('moon', 'चन्द्र', 3)),
              'ग्रह मैत्री'),
          0.5);
      expect(
          _koota(
              _match(
                  _inRashi('moon', 'चन्द्र', 1), _inRashi('moon', 'चन्द्र', 6)),
              'ग्रह मैत्री'),
          0.5);
      expect(
          _koota(
              _match(_inRashi('moon', 'चन्द्र', 1),
                  _inRashi('moon', 'चन्द्र', 10)),
              'ग्रह मैत्री'),
          0.5);
    });
  });

  group('Mangal Dosha', () {
    test('is checked from Lagna, Moon and Venus', () {
      final PlanetPosition boyLagna = _inRashi('lagna', 'लग्न', 1); // Aries
      final PlanetPosition boyMoon = _inRashi('moon', 'चन्द्र', 2); // Taurus
      final PlanetPosition boyMars = _inRashi('mars', 'मंगल', 4); // Cancer
      final PlanetPosition girlMoon = _inRashi('moon', 'चन्द्र', 7);
      final PlanetPosition girlMars = _inRashi('mars', 'मंगल', 4); // Cancer: 10th from her Moon, no dosha

      final GunMilanResult withoutLagna = GunMilanEngine.calculate(
        boyMoon: boyMoon,
        girlMoon: girlMoon,
        boyMars: boyMars,
        girlMars: girlMars,
      );
      expect(withoutLagna.mangalDoshaBoy, isFalse,
          reason: 'from the Moon alone Mars is in the 3rd (no dosha house)');

      final GunMilanResult withLagna = GunMilanEngine.calculate(
        boyMoon: boyMoon,
        girlMoon: girlMoon,
        boyMars: boyMars,
        girlMars: girlMars,
        boyLagna: boyLagna,
      );
      expect(withLagna.mangalDoshaBoy, isTrue,
          reason: 'from the Lagna Mars is in the 4th (dosha, no cancellation)');
      expect(withLagna.mangalBoyDetail, contains('लग्न'));
    });

    test('own-sign and exalted Mars cancel the dosha (parihara)', () {
      // Mars in Aries (own) in the 7th from the Moon: cancelled.
      final GunMilanResult own = GunMilanEngine.calculate(
        boyMoon: _inRashi('moon', 'चन्द्र', 7), // Libra
        girlMoon: _inRashi('moon', 'चन्द्र', 1),
        boyMars: _inRashi('mars', 'मंगल', 1), // Aries
        girlMars: _inRashi('mars', 'मंगल', 5),
      );
      expect(own.mangalDoshaBoy, isFalse);
      expect(own.mangalBoyDetail, contains('भंग'));
      expect(own.mangalBoyDetail, contains('स्वराशि'));

      // Mars in Capricorn (exalted) in the 4th from the Moon: cancelled.
      final GunMilanResult exalted = GunMilanEngine.calculate(
        boyMoon: _inRashi('moon', 'चन्द्र', 7), // Libra
        girlMoon: _inRashi('moon', 'चन्द्र', 1),
        boyMars: _inRashi('mars', 'मंगल', 10), // Capricorn
        girlMars: _inRashi('mars', 'मंगल', 5),
      );
      expect(exalted.mangalDoshaBoy, isFalse);
      expect(exalted.mangalBoyDetail, contains('उच्च'));
    });

    test('Jupiter aspecting Mars cancels; house-sign exception exempts', () {
      // Mars Taurus in 2nd from Moon Aries (hit); Jupiter Scorpio is in the
      // 7th from Mars (Jupiter aspects Mars) -> cancelled.
      final GunMilanResult byJupiter = GunMilanEngine.calculate(
        boyMoon: _inRashi('moon', 'चन्द्र', 1),
        girlMoon: _inRashi('moon', 'चन्द्र', 1),
        boyMars: _inRashi('mars', 'मंगल', 2), // Taurus
        girlMars: _inRashi('mars', 'मंगल', 5),
        boyJupiter: _inRashi('jupiter', 'गुरु', 8), // Scorpio
      );
      expect(byJupiter.mangalDoshaBoy, isFalse);
      expect(byJupiter.mangalBoyDetail, contains('गुरु-दृष्टि'));

      // Mars Gemini in 2nd from Moon Taurus: Gemini is the house-2
      // exception sign, so no hit at all.
      final GunMilanResult exempt = GunMilanEngine.calculate(
        boyMoon: _inRashi('moon', 'चन्द्र', 2), // Taurus
        girlMoon: _inRashi('moon', 'चन्द्र', 1),
        boyMars: _inRashi('mars', 'मंगल', 3), // Gemini
        girlMars: _inRashi('mars', 'मंगल', 5),
      );
      expect(exempt.mangalDoshaBoy, isFalse);
      expect(exempt.mangalBoyDetail, contains('अपवाद'));
    });

    test('both partners manglik cancels both (mutual parihara)', () {
      final GunMilanResult r = GunMilanEngine.calculate(
        boyMoon: _inRashi('moon', 'चन्द्र', 1), // Aries
        girlMoon: _inRashi('moon', 'चन्द्र', 1), // Aries
        boyMars: _inRashi('mars', 'मंगल', 4), // Cancer: 4th from Aries
        girlMars: _inRashi('mars', 'मंगल', 7), // Libra: 7th from Aries
      );
      expect(r.mangalDoshaBoy, isFalse);
      expect(r.mangalDoshaGirl, isFalse);
      expect(r.mangalBoyDetail, contains('परस्पर'));
      expect(r.mangalGirlDetail, contains('परस्पर'));
    });
  });

  group('Vashya half-sign and parihara notes (PR-B)', () {
    test('Purva Ashadha splits manava/chatushpada by pada', () {
      // Girl Moon Aries (5 deg, chatushpada) via _match defaults.
      final GunMilanResult firstPada = GunMilanEngine.calculate(
        boyMoon: _atLon('moon', 'चन्द्र', 240 + 14), // Purva Ashadha pada 1
        girlMoon: _inRashi('moon', 'चन्द्र', 1),
        boyMars: _inRashi('mars', 'मंगल', 1),
        girlMars: _inRashi('mars', 'मंगल', 7),
      );
      expect(_koota(firstPada, 'वश्य'), 1,
          reason: 'manava with chatushpada scores one');

      final GunMilanResult secondPada = GunMilanEngine.calculate(
        boyMoon: _atLon('moon', 'चन्द्र', 240 + 18), // Purva Ashadha pada 2
        girlMoon: _inRashi('moon', 'चन्द्र', 1),
        boyMars: _inRashi('mars', 'मंगल', 1),
        girlMars: _inRashi('mars', 'मंगल', 7),
      );
      expect(_koota(secondPada, 'वश्य'), 2,
          reason: 'chatushpada with chatushpada scores two');
    });

    test('bhakoot same-lord cancellation restores full 7 (book rule)', () {
      // Taurus (Venus) to Libra (Venus): 6/8 pair dosha, same lord.
      final GunMilanResult r = _match(
        _inRashi('moon', 'चन्द्र', 2),
        _inRashi('moon', 'चन्द्र', 7),
      );
      expect(_koota(r, 'भकूट'), 7);
      expect(_detail(r, 'भकूट'), contains('भंग'));
    });

    test('nadi note names same-rashi cancellation, points stay zero', () {
      // Krittika (3) and Rohini (4): both Antya, both Taurus Moon sign.
      final GunMilanResult r = _match(
        _inNakshatra('moon', 'चन्द्र', 3),
        _inNakshatra('moon', 'चन्द्र', 4),
      );
      expect(_koota(r, 'नाड़ी'), 0);
      expect(_detail(r, 'नाड़ी'), contains('भंग'));
    });

    test('gana note names the lords-friends cancellation', () {
      // Bharani (Manushya, Aries lord Mangal) with Jyeshtha (Rakshasa,
      // Scorpio lord Mangal): gana = 1 (low), same sign-lord (maitri 5).
      final GunMilanResult r = _match(
        _inNakshatra('moon', 'चन्द्र', 2),
        _inNakshatra('moon', 'चन्द्र', 18),
      );
      expect(_koota(r, 'गण'), 1);
      expect(_detail(r, 'गण'), contains('भंग'));
    });
  });

  group('Bhakoot same-lord and Panchadha display (Dec 2026)', () {
    String detailOf(GunMilanResult r, String name) =>
        r.kootas.firstWhere((KootaScore k) => k.name == name).detail;

    test('bhakoot dosha with the same sign-lord restores full 7', () {
      // Taurus (Venus) and Libra (Venus): 6/8 pair, same lord.
      final GunMilanResult r = _match(
        _inRashi('moon', 'चन्द्र', 2),
        _inRashi('moon', 'चन्द्र', 7),
      );
      expect(_koota(r, 'भकूट'), 7);
      expect(detailOf(r, 'भकूट'), contains('7 गुण'));
    });

    test('bhakoot dosha with different lords stays zero', () {
      // Aries (Mars) to Taurus (Venus): 2/12 pair, different lords.
      final GunMilanResult r = _match(
        _inRashi('moon', 'चन्द्र', 1),
        _inRashi('moon', 'चन्द्र', 2),
      );
      expect(_koota(r, 'भकूट'), 0);
    });

    ChartPayload chartWith({
      required int lagnaRashi,
      required Map<String, double> lons,
    }) {
      const Map<String, String> names = <String, String>{
        'sun': 'सूर्य', 'moon': 'चन्द्र', 'mars': 'मंगल', 'mercury': 'बुध',
        'jupiter': 'गुरु', 'venus': 'शुक्र', 'saturn': 'शनि',
        'rahu': 'राहु', 'ketu': 'केतु',
      };
      final Map<String, PlanetPosition> planets = <String, PlanetPosition>{
        for (final MapEntry<String, double> e in lons.entries)
          e.key: PlanetPosition.fromLongitude(
            id: e.key,
            nameHindi: names[e.key] ?? e.key,
            nirayanaLon: e.value,
          ),
      };
      planets['lagna'] = PlanetPosition.fromLongitude(
        id: 'lagna',
        nameHindi: 'लग्न',
        nirayanaLon: (lagnaRashi - 1) * 30.0 + 10,
      );
      final Map<int, HouseDetail> houses = <int, HouseDetail>{
        for (int h = 1; h <= 12; h++)
          h: HouseDetail(
            houseNum: h,
            rashi: ((lagnaRashi - 1 + h - 1) % 12) + 1,
            rashiName: rashiNamesHindi[((lagnaRashi - 1 + h - 1) % 12)],
            planets: planets.entries
                .where((MapEntry<String, PlanetPosition> e) =>
                    e.value.rashi == ((lagnaRashi - 1 + h - 1) % 12) + 1)
                .map((MapEntry<String, PlanetPosition> e) => e.key)
                .toList(),
          ),
      };
      return ChartPayload(
        chartType: 'd1',
        engineVersion: 'test',
        computedAt: '2026-12-07T00:00:00.000Z',
        lagnaRashi: lagnaRashi,
        planets: planets,
        houses: houses,
      );
    }

    test('panchadha label combines natural and tatkalika relations', () {
      // Boy: Moon Aries (lord Mangal in Virgo). Girl: Moon Taurus (lord
      // Shukra in Pisces). Naisargika Mangal->Shukra = neutral; tatkalika
      // Virgo->Pisces offset 6 = sama. सम expected.
      final ChartPayload boy = chartWith(
        lagnaRashi: 1,
        lons: <String, double>{
          'moon': 10,
          'mars': 160, // Virgo
          'venus': 130,
        },
      );
      final ChartPayload girl = chartWith(
        lagnaRashi: 2,
        lons: <String, double>{
          'moon': 40, // Taurus
          'venus': 340, // Pisces
          'mars': 100,
        },
      );
      expect(GunMilanEngine.panchadhaLabel(boy, girl), 'सम');
    });
  });

  test('a match never exceeds 36 points and reports all eight kootas', () {
    final GunMilanResult result = GunMilanEngine.calculate(
      boyMoon: _inRashi('moon', 'चन्द्र', 4),
      girlMoon: _inRashi('moon', 'चन्द्र', 8),
      boyMars: _inRashi('mars', 'मंगल', 1),
      girlMars: _inRashi('mars', 'मंगल', 7),
    );
    expect(result.total, inInclusiveRange(0, 36));
    expect(result.maxTotal, 36);
    expect(result.kootas, hasLength(8));
  });
}
