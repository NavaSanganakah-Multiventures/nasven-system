// Research rows: true (स्पष्ट), mean (मध्यम), aphelion (मंदोच्च) and
// perihelion (शीघ्रोच्च) for every graha, with distance, declination and
// the current alt/az from the chosen place.

import 'package:astro_ephemeris/astronomy.dart';

import 'ayanamsa.dart';
import 'ephemeris.dart';
import 'lagna.dart';
import 'mean_elements.dart';
import 'sky_frame.dart';

class GrahaResearchRow {
  const GrahaResearchRow({
    required this.id,
    required this.nameHindi,
    required this.rashi,
    required this.rashiName,
    required this.degreeInRashi,
    required this.nakshatra,
    required this.nakshatraName,
    required this.pada,
    required this.nakshatraLord,
    required this.trueLon,
    required this.meanLon,
    required this.mandoch,
    required this.sheeghroch,
    required this.gati,
    required this.gatiType,
    required this.retrograde,
    required this.distanceAu,
    required this.declination,
    required this.altitude,
    required this.azimuth,
    required this.outer,
  });

  final String id, nameHindi, rashiName, nakshatraName, nakshatraLord, gatiType;
  final int rashi, nakshatra, pada;
  final double degreeInRashi;
  final double trueLon, meanLon, mandoch, sheeghroch;
  final double gati, distanceAu, declination, altitude, azimuth;
  final bool retrograde, outer;

  bool get hasMandoch => !mandoch.isNaN && !sheeghroch.isNaN;
}

class GrahaResearchResult {
  const GrahaResearchResult({
    required this.rows,
    required this.utc,
    required this.latitude,
    required this.longitude,
    required this.ayanamsa,
    required this.lstHours,
    required this.obliquity,
    required this.lagnaLongitude,
    required this.lagnaRashi,
  });

  final List<GrahaResearchRow> rows;
  final DateTime utc;
  final double latitude, longitude, ayanamsa, lstHours, obliquity;
  final double lagnaLongitude;
  final int lagnaRashi;
}

class GrahaResearchEngine {
  const GrahaResearchEngine._();

  static const List<String> _vedicBodies = <String>[
    'sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn', 'rahu', 'ketu',
  ];
  static const List<String> _outerBodies = <String>['uranus', 'neptune'];

  static GrahaResearchResult calculate({
    required DateTime utc,
    required double latitude,
    required double longitude,
  }) {
    final AstroTime time = AstroTime.fromDateTime(utc);
    final double ayanamsa = calculateLahiriAyanamsa(time);
    final double t = time.tt / 36525.0;
    final SkyFrame sky = buildSkyFrame(SkyFrameArgs(
      utcMs: utc.millisecondsSinceEpoch,
      latitude: latitude,
      longitude: longitude,
    ));
    final Map<String, SkyBody> skyById = <String, SkyBody>{
      for (final SkyBody body in sky.bodies) body.id: body,
    };
    final Map<String, PlanetPosition> planets = EphemerisEngine.calculatePlanets(utc);
    final List<GrahaResearchRow> rows = <GrahaResearchRow>[];

    for (final String id in _vedicBodies) {
      final PlanetPosition p = planets[id]!;
      final MeanPosition mean = MeanElements.forBody(id, time);
      final SkyBody? s = skyById[id];
      rows.add(_row(
        p: p,
        mean: mean,
        ayanamsa: ayanamsa,
        sky: s,
        outer: false,
      ));
    }

    for (final String id in _outerBodies) {
      final Body body = id == 'uranus' ? Body.uranus : Body.neptune;
      final EclipticCoordinates ecl = ecliptic(geoVector(body, time, true));
      final double sidereal = normalizeAngle(ecl.elon - ayanamsa);
      final PlanetPosition p = PlanetPosition.fromLongitude(
        id: id,
        nameHindi: id == 'uranus' ? 'यूरेनस' : 'नेपच्यून',
        nirayanaLon: sidereal,
      );
      final MeanPosition mean = MeanElements.forBody(id, time);
      final SkyBody? s = skyById[id];
      rows.add(_row(
        p: p,
        mean: mean,
        ayanamsa: ayanamsa,
        sky: s,
        outer: true,
      ));
    }

    final PlanetPosition lagna = LagnaEngine.calculateLagna(
      utcTime: utc,
      latitude: latitude,
      longitude: longitude,
    );
    return GrahaResearchResult(
      rows: rows,
      utc: utc,
      latitude: latitude,
      longitude: longitude,
      ayanamsa: ayanamsa,
      lstHours: sky.lstHours,
      obliquity: getObliquityDegrees(t),
      lagnaLongitude: lagna.nirayanaLon,
      lagnaRashi: lagna.rashi,
    );
  }

  static GrahaResearchRow _row({
    required PlanetPosition p,
    required MeanPosition mean,
    required double ayanamsa,
    required SkyBody? sky,
    required bool outer,
  }) {
    final double meanSidereal = normalizeAngle(mean.longitude - ayanamsa);
    final double mandoch = mean.hasAphelion
        ? normalizeAngle(mean.aphelion - ayanamsa)
        : double.nan;
    final double sheeghroch = mean.hasAphelion
        ? normalizeAngle(mean.perihelion - ayanamsa)
        : double.nan;
    return GrahaResearchRow(
      id: p.id,
      nameHindi: p.nameHindi,
      rashi: p.rashi,
      rashiName: p.rashiName,
      degreeInRashi: p.degreeInRashi,
      nakshatra: p.nakshatra,
      nakshatraName: p.nakshatraName,
      pada: p.pada,
      nakshatraLord: p.nakshatraLord,
      trueLon: p.nirayanaLon,
      meanLon: meanSidereal,
      mandoch: mandoch,
      sheeghroch: sheeghroch,
      gati: p.gati,
      gatiType: p.gatiType,
      retrograde: p.isRetrograde,
      distanceAu: sky?.distanceAu ?? 0,
      declination: sky?.dec ?? 0,
      altitude: sky?.altitude ?? 0,
      azimuth: sky?.azimuth ?? 0,
      outer: outer,
    );
  }
}
