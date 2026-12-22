import 'package:flutter_test/flutter_test.dart';
import 'package:nasven_astrology_offline/engine/dosha.dart';
import 'package:nasven_astrology_offline/engine/ephemeris.dart';

PlanetPosition position(String id, double longitude) =>
    PlanetPosition.fromLongitude(
      id: id,
      nameHindi: id,
      nirayanaLon: longitude,
    );

void main() {
  test('Mangal uses the Moon and Lagna independently', () {
    final result = DoshaEngine.mangalDosha(
      lagnaRashi: 1,
      moonRashi: 4,
      planets: {'mars': position('mars', 30)},
    );
    expect(result.lagnaHouse, 2);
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
