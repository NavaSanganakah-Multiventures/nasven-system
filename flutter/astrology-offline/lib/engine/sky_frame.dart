// The sky as seen from one place at one instant: alt/az for every body, the
// lagna, bright stars, the ecliptic path and the rashi marks.
//
// `buildSkyFrame` is a top-level function so the whole frame can be built in an
// isolate with `compute`.

import 'dart:math' as math;

import 'package:astro_ephemeris/astronomy.dart';

import 'ayanamsa.dart';
import 'bright_stars.dart';
import 'constants.dart';
import 'deep_sky_objects.dart';
import 'ephemeris.dart';
import 'lagna.dart';
import 'sky_frame_types.dart';

export 'sky_frame_types.dart';

const List<String> kSkyBodies = <String>[
  'sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn',
  'rahu', 'ketu', 'uranus', 'neptune',
];

const Map<String, Body> _bodies = <String, Body>{
  'sun': Body.sun,
  'moon': Body.moon,
  'mars': Body.mars,
  'mercury': Body.mercury,
  'jupiter': Body.jupiter,
  'venus': Body.venus,
  'saturn': Body.saturn,
  'uranus': Body.uranus,
  'neptune': Body.neptune,
};

const Map<String, String> _names = <String, String>{
  'uranus': 'यूरेनस',
  'neptune': 'नेपच्यून',
};

const Map<String, double> _magnitudes = <String, double>{
  'sun': -26.7,
  'moon': -12.7,
  'mars': -1.5,
  'mercury': 0.0,
  'jupiter': -2.5,
  'venus': -4.0,
  'saturn': 0.5,
  'rahu': 5.0,
  'ketu': 5.0,
  'uranus': 5.7,
  'neptune': 7.8,
};

const double _deg = math.pi / 180.0;
const double _rad = 180.0 / math.pi;

SkyFrame buildSkyFrame(SkyFrameArgs args) {
  final DateTime utc = DateTime.fromMillisecondsSinceEpoch(args.utcMs, isUtc: true);
  final AstroTime time = AstroTime.fromDateTime(utc);
  final double ayanamsa = calculateLahiriAyanamsa(time);
  final double lstHours = _normHours(siderealTime(time) + args.longitude / 15.0);
  final double lstDeg = lstHours * 15.0;
  final Map<String, PlanetPosition> planets = EphemerisEngine.calculatePlanets(utc);

  final List<SkyBody> bodies = <SkyBody>[];
  for (final String id in kSkyBodies) {
    if (id == 'rahu' || id == 'ketu') {
      final PlanetPosition p = planets[id]!;
      final Vector eqd = _eclipticToEqd(_normDeg(p.nirayanaLon + ayanamsa), 0, time);
      final Spherical sph = sphereFromVector(eqd);
      final (double az, double alt) = _altAz(sph.lon, sph.lat, lstDeg, args.latitude);
      bodies.add(SkyBody(
        id: id,
        nameHindi: p.nameHindi,
        azimuth: az,
        altitude: alt,
        ra: sph.lon,
        dec: sph.lat,
        distanceAu: 0,
        magnitude: _magnitudes[id] ?? 5.0,
        retrograde: true,
      ));
      continue;
    }
    final Body? body = _bodies[id];
    if (body == null) continue;
    final Vector eqj = geoVector(body, time, true);
    final Vector eqd = rotateVector(rotationEqjEqd(time), eqj);
    final Spherical sph = sphereFromVector(eqd);
    final (double az, double alt) = _altAz(sph.lon, sph.lat, lstDeg, args.latitude);
    final PlanetPosition? p = planets[id];
    bodies.add(SkyBody(
      id: id,
      nameHindi: p?.nameHindi ?? _names[id] ?? id,
      azimuth: az,
      altitude: alt,
      ra: sph.lon,
      dec: sph.lat,
      distanceAu: sph.dist,
      magnitude: _magnitudes[id] ?? 2.0,
      retrograde: p?.isRetrograde ?? false,
    ));
  }

  final PlanetPosition lagna = LagnaEngine.calculateLagna(
    utcTime: utc,
    latitude: args.latitude,
    longitude: args.longitude,
  );
  final Vector lagnaEqd = _eclipticToEqd(
    _normDeg(lagna.nirayanaLon + ayanamsa),
    0,
    time,
  );
  final Spherical lagnaSph = sphereFromVector(lagnaEqd);
  final (double lagnaAz, double lagnaAlt) =
      _altAz(lagnaSph.lon, lagnaSph.lat, lstDeg, args.latitude);

  final List<SkyStar> stars = <SkyStar>[];
  for (final BrightStar star in brightStars) {
    final (double az, double alt) =
        _j2000ToAltAz(star.ra, star.dec, time, lstDeg, args.latitude);
    stars.add(SkyStar(
      name: star.name,
      ra: star.ra,
      dec: star.dec,
      magnitude: star.magnitude,
      azimuth: az,
      altitude: alt,
    ));
  }

  final List<SkyDeepSkyObject> deepSkyObjects = <SkyDeepSkyObject>[];
  for (final DeepSkyCatalogItem item in deepSkyCatalog) {
    final (double az, double alt) =
        _j2000ToAltAz(item.ra, item.dec, time, lstDeg, args.latitude);
    deepSkyObjects.add(SkyDeepSkyObject(
      id: item.id,
      nameHindi: item.nameHindi,
      nameEn: item.nameEn,
      kindHindi: item.kindHindi,
      ra: item.ra,
      dec: item.dec,
      magnitude: item.magnitude,
      azimuth: az,
      altitude: alt,
    ));
  }

  // The rashi marks are sidereal: shift the tropical ecliptic by the ayanamsa
  // so Aries starts at the sidereal zero point, not the tropical equinox.
  final List<SkyPoint> ecliptic = <SkyPoint>[];
  final List<SkyPoint> north = <SkyPoint>[];
  final List<SkyPoint> south = <SkyPoint>[];
  final List<SkyMarker> marks = <SkyMarker>[];
  for (int lon = 0; lon <= 360; lon += 2) {
    final double tropical = _normDeg(lon + ayanamsa);
    final Vector eqd = _eclipticToEqd(tropical, 0, time);
    final Spherical sph = sphereFromVector(eqd);
    final (double az, double alt) = _altAz(sph.lon, sph.lat, lstDeg, args.latitude);
    ecliptic.add(SkyPoint(azimuth: az, altitude: alt));

    final Vector eqdN = _eclipticToEqd(tropical, 5, time);
    final Spherical sphN = sphereFromVector(eqdN);
    final (double azN, double altN) = _altAz(sphN.lon, sphN.lat, lstDeg, args.latitude);
    north.add(SkyPoint(azimuth: azN, altitude: altN));

    final Vector eqdS = _eclipticToEqd(tropical, -5, time);
    final Spherical sphS = sphereFromVector(eqdS);
    final (double azS, double altS) = _altAz(sphS.lon, sphS.lat, lstDeg, args.latitude);
    south.add(SkyPoint(azimuth: azS, altitude: altS));
  }
  for (int i = 0; i < 12; i++) {
    final Vector eqd = _eclipticToEqd(_normDeg(i * 30.0 + ayanamsa), 0, time);
    final Spherical sph = sphereFromVector(eqd);
    final (double az, double alt) = _altAz(sph.lon, sph.lat, lstDeg, args.latitude);
    marks.add(SkyMarker(azimuth: az, altitude: alt, label: rashiNamesHindi[i]));
  }

  return SkyFrame(
    utc: utc,
    latitude: args.latitude,
    longitude: args.longitude,
    ayanamsa: ayanamsa,
    lstHours: lstHours,
    lagnaAzimuth: lagnaAz,
    lagnaAltitude: lagnaAlt,
    lagnaLongitude: lagna.nirayanaLon,
    bodies: bodies,
    stars: stars,
    ecliptic: ecliptic,
    eclipticNorth: north,
    eclipticSouth: south,
    rashiMarks: marks,
    deepSkyObjects: deepSkyObjects,
  );
}

(double, double) _j2000ToAltAz(
  double raDeg,
  double decDeg,
  AstroTime time,
  double lstDeg,
  double latDeg,
) {
  final Vector eqj = vectorFromSphere(Spherical(decDeg, raDeg, 1), time);
  final Vector eqd = rotateVector(rotationEqjEqd(time), eqj);
  final Spherical sph = sphereFromVector(eqd);
  return _altAz(sph.lon, sph.lat, lstDeg, latDeg);
}

Vector _eclipticToEqd(double lonDeg, double latDeg, AstroTime time) {
  final Vector ect = vectorFromSphere(Spherical(latDeg, lonDeg, 1), time);
  return rotateVector(rotationEctEqd(time), ect);
}

(double, double) _altAz(double raDeg, double decDeg, double lstDeg, double latDeg) {
  final double dec = decDeg * _deg;
  final double lat = latDeg.clamp(-89.5, 89.5) * _deg;
  final double ha = (lstDeg - raDeg) * _deg;
  final double sinAlt = math.sin(dec) * math.sin(lat) +
      math.cos(dec) * math.cos(lat) * math.cos(ha);
  final double alt = math.asin(sinAlt.clamp(-1.0, 1.0));
  final double cosAlt = math.cos(alt);
  double az;
  if (cosAlt.abs() < 1e-9) {
    az = 0;
  } else {
    final double sinAz = -math.cos(dec) * math.sin(ha) / cosAlt;
    final double cosAz = (math.sin(dec) - sinAlt * math.sin(lat)) /
        (cosAlt * math.cos(lat));
    az = math.atan2(sinAz, cosAz);
  }
  return (_normDeg(az * _rad), alt * _rad);
}

double _normHours(double hours) {
  double h = hours % 24.0;
  if (h < 0) h += 24.0;
  return h;
}

double _normDeg(double degrees) {
  double d = degrees % 360.0;
  if (d < 0) d += 360.0;
  return d;
}
