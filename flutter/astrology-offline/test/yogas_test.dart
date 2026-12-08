// Yoga detection (Dec 2026 expansion): Adhi, Sunapha/Anapha/Durudhura,
// Shakata (+bhanga), Kala Sarpa and Kemadruma-bhanga, on crafted charts.

import 'package:flutter_test/flutter_test.dart';
import 'package:nasven_astrology_offline/engine/chart_calculator.dart';
import 'package:nasven_astrology_offline/engine/constants.dart';
import 'package:nasven_astrology_offline/engine/ephemeris.dart';
import 'package:nasven_astrology_offline/engine/yogas.dart';

const Map<String, String> _names = <String, String>{
  'sun': 'सूर्य', 'moon': 'चन्द्र', 'mars': 'मंगल', 'mercury': 'बुध',
  'jupiter': 'गुरु', 'venus': 'शुक्र', 'saturn': 'शनि',
  'rahu': 'राहु', 'ketu': 'केतु', 'lagna': 'लग्न',
};

/// Chart from explicit longitudes (degrees, sidereal). Houses derive from
/// the lagna longitude's sign; planet-in-house lists follow each graha sign.
ChartPayload _chartFromLons({
  required double lagnaLon,
  required Map<String, double> lons,
}) {
  final Map<String, PlanetPosition> planets = <String, PlanetPosition>{};
  lons.forEach((String id, double lon) {
    planets[id] = PlanetPosition.fromLongitude(
      id: id,
      nameHindi: _names[id] ?? id,
      nirayanaLon: lon,
    );
  });
  planets['lagna'] = PlanetPosition.fromLongitude(
    id: 'lagna',
    nameHindi: 'लग्न',
    nirayanaLon: lagnaLon,
  );
  final int lagnaRashi = (lagnaLon / 30).floor() % 12 + 1;
  final Map<int, HouseDetail> houses = <int, HouseDetail>{};
  for (int h = 1; h <= 12; h++) {
    final int rashi = ((lagnaRashi - 1 + h - 1) % 12) + 1;
    final List<String> inHouse = planets.entries
        .where((MapEntry<String, PlanetPosition> e) => e.value.rashi == rashi)
        .map((MapEntry<String, PlanetPosition> e) => e.key)
        .toList();
    houses[h] = HouseDetail(
      houseNum: h,
      rashi: rashi,
      rashiName: rashiNamesHindi[rashi - 1],
      planets: inHouse,
    );
  }
  return ChartPayload(
    chartType: 'd1',
    engineVersion: 'test',
    computedAt: '2026-12-07T00:00:00.000Z',
    lagnaRashi: lagnaRashi,
    planets: planets,
    houses: houses,
  );
}

double _lon(int rashi, [double deg = 10]) => (rashi - 1) * 30.0 + deg;

List<String> _namesOf(ChartPayload c) =>
    YogaEngine.detect(c).map((Yoga y) => y.name).toList();

Map<String, double> _base() => <String, double>{
      'sun': _lon(5), 'moon': _lon(1), 'mars': _lon(2), 'mercury': _lon(6),
      'jupiter': _lon(9), 'venus': _lon(11), 'saturn': _lon(10),
    };

void main() {
  group('Lunar yogas (Dec 2026 expansion)', () {
    test('Adhi: benefic in 6/7/8th from Moon', () {
      final Map<String, double> lons = _base()..['jupiter'] = _lon(7); // Libra, 7th from Aries Moon
      final ChartPayload c = _chartFromLons(lagnaLon: _lon(1), lons: lons);
      expect(_namesOf(c), contains('अधि योग'));
    });

    test('Sunapha only: graha in 2nd from Moon, none in 12th', () {
      final ChartPayload c = _chartFromLons(lagnaLon: _lon(1), lons: _base());
      final List<String> names = _namesOf(c);
      expect(names, contains('सुनफा योग'));
      expect(names, isNot(contains('दुरुधुरा योग')));
      expect(names, isNot(contains('अनफा योग')));
    });

    test('Durudhura: grahas on both sides of the Moon', () {
      final Map<String, double> lons = _base()..['venus'] = _lon(12); // Pisces, 12th from Aries
      final ChartPayload c = _chartFromLons(lagnaLon: _lon(1), lons: lons);
      final List<String> names = _namesOf(c);
      expect(names, contains('दुरुधुरा योग'));
      expect(names, isNot(contains('सुनफा योग')));
    });

    test('Kemadruma with Jupiter in kendra from Moon is cancelled', () {
      final Map<String, double> lons = <String, double>{
        'sun': _lon(4), 'moon': _lon(1), 'mars': _lon(6),
        'mercury': _lon(7), 'jupiter': _lon(10), 'venus': _lon(11),
        'saturn': _lon(8),
      };
      final ChartPayload c = _chartFromLons(lagnaLon: _lon(1), lons: lons);
      final List<String> names = _namesOf(c);
      expect(names, contains('केमद्रुम भंग'));
      expect(names, isNot(contains('केमद्रुम योग')));
    });

    test('Kemadruma stands when no kendra Jupiter rescues it', () {
      final Map<String, double> lons = <String, double>{
        'sun': _lon(4), 'moon': _lon(1), 'mars': _lon(6),
        'mercury': _lon(7), 'jupiter': _lon(9), 'venus': _lon(11),
        'saturn': _lon(8),
      };
      final ChartPayload c = _chartFromLons(lagnaLon: _lon(1), lons: lons);
      final List<String> names = _namesOf(c);
      expect(names, contains('केमद्रुम योग'));
      expect(names, isNot(contains('केमद्रुम भंग')));
    });

    test('Kemadruma is not cancelled by the Sun alone in the 2nd', () {
      // Sun sits 2nd from the Moon, but Sunapha/Anapha exclude the Sun, so
      // the Moon is still isolated. Also no kendra Jupiter rescues it.
      final Map<String, double> lons = <String, double>{
        'sun': _lon(2), 'moon': _lon(1), 'mars': _lon(6),
        'mercury': _lon(7), 'jupiter': _lon(9), 'venus': _lon(11),
        'saturn': _lon(8),
      };
      final ChartPayload c = _chartFromLons(lagnaLon: _lon(1), lons: lons);
      final List<String> names = _namesOf(c);
      expect(names, contains('केमद्रुम योग'));
      expect(names, isNot(contains('केमद्रुम भंग')));
    });

    test('Shakata: Jupiter 6th from Moon, not in lagna kendra', () {
      final Map<String, double> lons = _base()..['jupiter'] = _lon(6); // Virgo, 6th from Aries
      final ChartPayload c = _chartFromLons(lagnaLon: _lon(1), lons: lons);
      expect(_namesOf(c), contains('शकट योग'));
    });

    test('Shakata bhanga: Jupiter kendra from Lagna cancels', () {
      final Map<String, double> lons = _base()..['jupiter'] = _lon(6);
      final ChartPayload c = _chartFromLons(lagnaLon: _lon(6), lons: lons); // Virgo lagna, Jupiter in 1st
      final List<String> names = _namesOf(c);
      expect(names, contains('शकट भंग'));
      expect(names, isNot(contains('शकट योग')));
    });

    test('Kala Sarpa: all grahas on one side of the Rahu-Ketu axis', () {
      final Map<String, double> lons = <String, double>{
        'sun': 40, 'moon': 70, 'mars': 100, 'mercury': 130,
        'jupiter': 165, 'venus': 160, 'saturn': 170,
        'rahu': 10, 'ketu': 190,
      };
      final ChartPayload c = _chartFromLons(lagnaLon: 70, lons: lons);
      expect(_namesOf(c), contains('कालसर्प योग'));

      final Map<String, double> broken = Map<String, double>.from(lons)
        ..['saturn'] = 220; // crosses to the other side
      final ChartPayload c2 = _chartFromLons(lagnaLon: 70, lons: broken);
      expect(_namesOf(c2), isNot(contains('कालसर्प योग')));
    });
  });
}
