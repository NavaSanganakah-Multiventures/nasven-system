import 'package:flutter_test/flutter_test.dart';
import 'package:nasven_astrology_offline/engine/dosha.dart';
import 'package:nasven_astrology_offline/engine/ephemeris.dart';
import 'package:nasven_astrology_offline/engine/gun_milan.dart';
import 'package:nasven_astrology_offline/engine/kundli_basic.dart';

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
}
