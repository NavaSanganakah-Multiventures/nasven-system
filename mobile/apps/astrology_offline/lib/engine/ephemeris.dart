// Planetary Ephemeris calculation engine for NASVEN Jyotish Offline.
// Pure Dart. 100% offline, zero network latency, zero cloud leakage.
// Computes Longitude, Daily Velocity (Gati), and Latitude (Shar / Vikshepa).
// Rule 12 compliant (< 250 lines).

import 'dart:math' as math;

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
    this.shar = 0.0,
    this.sharDisha = 'सम',
    this.gati = 0.0,
    this.gatiType = 'मार्गी',
    this.gatiLabel = 'सम',
    this.sharGati = 0.0,
    this.sharGatiDisha = 'स्थिर',
  });

  final String id, nameHindi, rashiName, nakshatraName, nakshatraLord, rashiLord;
  final double nirayanaLon, degreeInRashi, shar, gati, sharGati;
  final int rashi, nakshatra, pada;
  final String sharDisha, gatiType, gatiLabel, sharGatiDisha;

  bool get isRetrograde => gatiType == 'वक्री';
  String get formattedDegree => formatDegMinSec(degreeInRashi);
  String get formattedGati => formatDegMinSec(gati.abs());
  String get formattedShar => shar.abs() < 0.0001 ? '00° 00\' 00" सम' : '${formatDegMinSec(shar.abs())} $sharDisha';
  String get formattedSharGati => '${formatDegMinSec(sharGati.abs())} $sharGatiDisha';

  static PlanetPosition fromLongitude({
    required String id,
    required String nameHindi,
    required double nirayanaLon,
    double shar = 0.0,
    String sharDisha = 'सम',
    double gati = 0.0,
    String gatiType = 'मार्गी',
    String gatiLabel = 'सम',
    double sharGati = 0.0,
    String sharGatiDisha = 'स्थिर',
  }) {
    final double norm = normalizeAngle(nirayanaLon);
    final int signIndex = (norm / degPerRashi).floor();
    final int rashiNum = signIndex + 1;
    final double degInSign = norm % degPerRashi;
    final int nakIndex = (norm / degPerNakshatra).floor().clamp(0, 26);
    final int nakNum = nakIndex + 1;
    final int padaNum = ((norm % degPerNakshatra) / degPerPada).floor() + 1;

    return PlanetPosition(
      id: id, nameHindi: nameHindi, nirayanaLon: norm, rashi: rashiNum,
      rashiName: rashiNamesHindi[signIndex], degreeInRashi: degInSign,
      nakshatra: nakNum, nakshatraName: nakshatraNamesHindi[nakIndex],
      pada: padaNum.clamp(1, 4), nakshatraLord: nakshatraLordsHindi[nakIndex % 9],
      rashiLord: rashiLordsHindi[signIndex], shar: shar, sharDisha: sharDisha,
      gati: gati, gatiType: gatiType, gatiLabel: gatiLabel,
      sharGati: sharGati, sharGatiDisha: sharGatiDisha,
    );
  }

  Map<String, Object?> toJson() => <String, Object?>{
    'id': id, 'name': nameHindi, 'nirayana': double.parse(nirayanaLon.toStringAsFixed(4)),
    'rashi': rashi, 'rashi_name': rashiName, 'degree_in_rashi': double.parse(degreeInRashi.toStringAsFixed(4)),
    'nakshatra': nakshatra, 'nakshatra_name': nakshatraName, 'pada': pada,
    'nakshatra_lord': nakshatraLord, 'rashi_lord': rashiLord,
    'shar': double.parse(shar.toStringAsFixed(4)), 'shar_disha': sharDisha,
    'gati': double.parse(gati.toStringAsFixed(4)), 'gati_type': gatiType, 'gati_label': gatiLabel,
    'shar_gati': double.parse(sharGati.toStringAsFixed(4)), 'shar_gati_disha': sharGatiDisha,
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
      shar: (json['shar'] as num?)?.toDouble() ?? 0.0,
      sharDisha: (json['shar_disha'] as String?) ?? 'सम',
      gati: (json['gati'] as num?)?.toDouble() ?? 0.0,
      gatiType: (json['gati_type'] as String?) ?? 'मार्गी',
      gatiLabel: (json['gati_label'] as String?) ?? 'सम',
      sharGati: (json['shar_gati'] as num?)?.toDouble() ?? 0.0,
      sharGatiDisha: (json['shar_gati_disha'] as String?) ?? 'स्थिर',
    );
  }
}

class EphemerisEngine {
  const EphemerisEngine._();

  static const List<_PlanetMeta> _planetMetaList = [
    _PlanetMeta('sun', 'सूर्य', Body.sun, true),
    _PlanetMeta('moon', 'चन्द्र', Body.moon, false),
    _PlanetMeta('mars', 'मंगल', Body.mars, true),
    _PlanetMeta('mercury', 'बुध', Body.mercury, true),
    _PlanetMeta('jupiter', 'गुरु', Body.jupiter, true),
    _PlanetMeta('venus', 'शुक्र', Body.venus, true),
    _PlanetMeta('saturn', 'शनि', Body.saturn, true),
  ];

  static Map<String, PlanetPosition> calculatePlanets(DateTime utcTime) {
    final AstroTime timeNow = AstroTime.fromDateTime(utcTime);
    final double ayanamsaNow = calculateLahiriAyanamsa(timeNow);
    final double t = timeNow.tt / 36525.0;

    // Central-difference window: +/- 6 hours = +/- 0.25 days (NASVEN Gati standard)
    const double spanDays = 0.5;
    final AstroTime timeBefore = AstroTime.fromDateTime(utcTime.subtract(const Duration(hours: 6)));
    final AstroTime timeAfter = AstroTime.fromDateTime(utcTime.add(const Duration(hours: 6)));
    final double ayanamsaBefore = calculateLahiriAyanamsa(timeBefore);
    final double ayanamsaAfter = calculateLahiriAyanamsa(timeAfter);

    final Map<String, PlanetPosition> result = <String, PlanetPosition>{};

    for (final _PlanetMeta meta in _planetMetaList) {
      final EclipticCoordinates eclNow = ecliptic(geoVector(meta.body, timeNow, meta.aberration));
      final double nirayanaNow = toNirayana(eclNow.elon, ayanamsaNow);

      final EclipticCoordinates eclBefore = ecliptic(geoVector(meta.body, timeBefore, meta.aberration));
      final double nirayanaBefore = toNirayana(eclBefore.elon, ayanamsaBefore);

      final EclipticCoordinates eclAfter = ecliptic(geoVector(meta.body, timeAfter, meta.aberration));
      final double nirayanaAfter = toNirayana(eclAfter.elon, ayanamsaAfter);

      final double gatiRate = normalizeDelta(nirayanaAfter - nirayanaBefore) / spanDays;

      // शर is a graha's distance from the celestial equator. For the grahas that
      // is their ecliptic latitude; for सूर्य it is the क्रान्ति (declination),
      // because the Sun never leaves the ecliptic and its latitude is always
      // zero — which is why this column used to read 00°00'00" सम every day.
      final double obliquity = getObliquityDegrees(t);
      final bool isSun = meta.id == 'sun';
      final double sharNow = isSun
          ? _declinationDegrees(eclNow.elon, obliquity)
          : eclNow.elat;
      final double sharGati = isSun
          ? (_declinationDegrees(eclAfter.elon, obliquity) -
                  _declinationDegrees(eclBefore.elon, obliquity)) /
              spanDays
          : (eclAfter.elat - eclBefore.elat) / spanDays;

      final bool isLuminary = meta.id == 'sun' || meta.id == 'moon';
      final String gType = isLuminary
          ? 'मार्गी'
          : (gatiRate < -0.005 ? 'वक्री' : (gatiRate.abs() <= 0.005 ? 'स्थिर' : 'मार्गी'));

      final double meanSpeed = planetMeanSpeedDegPerDay[meta.id] ?? 1.0;
      final double ratio = gatiRate.abs() / meanSpeed;
      final String gLabel = ratio > 1.5 ? 'अतिचारी' : (ratio > 1.1 ? 'शीघ्र' : (ratio < 0.9 ? 'मंद' : 'सम'));

      final String sDisha = sharNow.abs() < 0.001 ? 'सम' : (sharNow > 0 ? 'उत्तर' : 'दक्षिण');
      final String sGatiDisha = sharGati.abs() < 0.001 ? 'स्थिर' : (sharGati > 0 ? 'उत्तर' : 'दक्षिण');

      result[meta.id] = PlanetPosition.fromLongitude(
        id: meta.id, nameHindi: meta.nameHindi, nirayanaLon: nirayanaNow,
        shar: sharNow, sharDisha: sDisha, gati: gatiRate, gatiType: gType,
        gatiLabel: gLabel, sharGati: sharGati, sharGatiDisha: sGatiDisha,
      );
    }

    // Mean Rahu & Ketu (Meeus mean lunar node model)
    final double rahuSayana = getRahuSayana(t);
    final double rahuNirayana = toNirayana(rahuSayana, ayanamsaNow);
    final double ketuNirayana = normalizeAngle(rahuNirayana + 180.0);
    const double nodeRate = -0.05295;

    result['rahu'] = PlanetPosition.fromLongitude(
      id: 'rahu', nameHindi: 'राहु', nirayanaLon: rahuNirayana, shar: 0.0,
      sharDisha: 'सम', gati: nodeRate, gatiType: 'वक्री', gatiLabel: 'सम',
      sharGati: 0.0, sharGatiDisha: 'स्थिर',
    );
    result['ketu'] = PlanetPosition.fromLongitude(
      id: 'ketu', nameHindi: 'केतु', nirayanaLon: ketuNirayana, shar: 0.0,
      sharDisha: 'सम', gati: nodeRate, gatiType: 'वक्री', gatiLabel: 'सम',
      sharGati: 0.0, sharGatiDisha: 'स्थिर',
    );

    return result;
  }

  /// क्रान्ति (declination) of the Sun in degrees, signed north (+) / south (-).
  static double _declinationDegrees(double sayanaLonDeg, double obliquityDeg) {
    final double lambda = sayanaLonDeg * math.pi / 180.0;
    final double epsilon = obliquityDeg * math.pi / 180.0;
    return math.asin(math.sin(lambda) * math.sin(epsilon)) * 180.0 / math.pi;
  }
}

class _PlanetMeta {
  const _PlanetMeta(this.id, this.nameHindi, this.body, this.aberration);
  final String id;
  final String nameHindi;
  final Body body;
  final bool aberration;
}
