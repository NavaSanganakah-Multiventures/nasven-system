// Planetary Ephemeris calculation engine for NASVEN Jyotish Offline.
// Pure Dart. 100% offline, zero network latency, zero cloud leakage.

import 'package:astro_ephemeris/astronomy.dart';

import 'ayanamsa.dart';
import 'constants.dart';

class PlanetPosition {
  const PlanetPosition({
    required this.id,
    required this.nameHindi,
    required this.nirayanaLon,
    required this.rashi,
    required this.rashiName,
    required this.degreeInRashi,
    required this.nakshatra,
    required this.nakshatraName,
    required this.pada,
    required this.nakshatraLord,
    required this.rashiLord,
  });

  final String id;
  final String nameHindi;
  final double nirayanaLon;
  final int rashi; // 1..12
  final String rashiName;
  final double degreeInRashi; // 0.0 .. < 30.0
  final int nakshatra; // 1..27
  final String nakshatraName;
  final int pada; // 1..4
  final String nakshatraLord;
  final String rashiLord;

  static PlanetPosition fromLongitude({
    required String id,
    required String nameHindi,
    required double nirayanaLon,
  }) {
    final double norm = normalizeAngle(nirayanaLon);
    final int signIndex = (norm / degPerRashi).floor();
    final int rashiNum = signIndex + 1;
    final double degInSign = norm % degPerRashi;

    final int nakIndex = (norm / degPerNakshatra).floor().clamp(0, 26);
    final int nakNum = nakIndex + 1;
    final int padaNum = ((norm % degPerNakshatra) / degPerPada).floor() + 1;

    return PlanetPosition(
      id: id,
      nameHindi: nameHindi,
      nirayanaLon: norm,
      rashi: rashiNum,
      rashiName: rashiNamesHindi[signIndex],
      degreeInRashi: degInSign,
      nakshatra: nakNum,
      nakshatraName: nakshatraNamesHindi[nakIndex],
      pada: padaNum.clamp(1, 4),
      nakshatraLord: nakshatraLordsHindi[nakIndex % 9],
      rashiLord: rashiLordsHindi[signIndex],
    );
  }

  Map<String, Object?> toJson() => <String, Object?>{
    'id': id,
    'name': nameHindi,
    'nirayana': double.parse(nirayanaLon.toStringAsFixed(4)),
    'rashi': rashi,
    'rashi_name': rashiName,
    'degree_in_rashi': double.parse(degreeInRashi.toStringAsFixed(4)),
    'nakshatra': nakshatra,
    'nakshatra_name': nakshatraName,
    'pada': pada,
    'nakshatra_lord': nakshatraLord,
    'rashi_lord': rashiLord,
  };

  factory PlanetPosition.fromJson(Map<String, Object?> json) {
    return PlanetPosition(
      id: json['id'] as String,
      nameHindi: json['name'] as String,
      nirayanaLon: (json['nirayana'] as num).toDouble(),
      rashi: json['rashi'] as int,
      rashiName: json['rashi_name'] as String,
      degreeInRashi: (json['degree_in_rashi'] as num).toDouble(),
      nakshatra: json['nakshatra'] as int,
      nakshatraName: json['nakshatra_name'] as String,
      pada: json['pada'] as int,
      nakshatraLord: json['nakshatra_lord'] as String,
      rashiLord: json['rashi_lord'] as String,
    );
  }
}

class EphemerisEngine {
  const EphemerisEngine._();

  static const List<_PlanetMeta> _planetMetaList = [
    _PlanetMeta('sun', 'सूर्य', Body.sun, true),
    _PlanetMeta('moon', 'चंद्र', Body.moon, false),
    _PlanetMeta('mars', 'मंगल', Body.mars, true),
    _PlanetMeta('mercury', 'बुध', Body.mercury, true),
    _PlanetMeta('jupiter', 'गुरु', Body.jupiter, true),
    _PlanetMeta('venus', 'शुक्र', Body.venus, true),
    _PlanetMeta('saturn', 'शनि', Body.saturn, true),
  ];

  /// Computes Sidereal planetary positions for the 9 Vedic grahas at [utcTime].
  static Map<String, PlanetPosition> calculatePlanets(DateTime utcTime) {
    final AstroTime time = AstroTime.fromDateTime(utcTime);
    final double ayanamsa = calculateLahiriAyanamsa(time);
    final double t = time.tt / 36525.0;

    final Map<String, PlanetPosition> result = <String, PlanetPosition>{};

    for (final _PlanetMeta meta in _planetMetaList) {
      final Vector vec = geoVector(meta.body, time, meta.aberration);
      final EclipticCoordinates ecl = ecliptic(vec);
      final double nirayana = toNirayana(ecl.elon, ayanamsa);
      result[meta.id] = PlanetPosition.fromLongitude(
        id: meta.id,
        nameHindi: meta.nameHindi,
        nirayanaLon: nirayana,
      );
    }

    // Mean Rahu & Ketu (Meeus mean lunar node model)
    final double rahuSayana = getRahuSayana(t);
    final double rahuNirayana = toNirayana(rahuSayana, ayanamsa);
    final double ketuNirayana = normalizeAngle(rahuNirayana + 180.0);

    result['rahu'] = PlanetPosition.fromLongitude(
      id: 'rahu',
      nameHindi: 'राहु',
      nirayanaLon: rahuNirayana,
    );

    result['ketu'] = PlanetPosition.fromLongitude(
      id: 'ketu',
      nameHindi: 'केतु',
      nirayanaLon: ketuNirayana,
    );

    return result;
  }
}

class _PlanetMeta {
  const _PlanetMeta(this.id, this.nameHindi, this.body, this.aberration);
  final String id;
  final String nameHindi;
  final Body body;
  final bool aberration;
}
