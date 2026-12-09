// Plain data types for the sky frame. Kept separate from the builder so the
// painter and the UI do not need the astronomy imports.

class SkyFrameArgs {
  const SkyFrameArgs({
    required this.utcMs,
    required this.latitude,
    required this.longitude,
  });

  final int utcMs;
  final double latitude;
  final double longitude;
}

class SkyPoint {
  const SkyPoint({required this.azimuth, required this.altitude});

  final double azimuth;
  final double altitude;
}

class SkyMarker extends SkyPoint {
  const SkyMarker({
    required super.azimuth,
    required super.altitude,
    required this.label,
  });

  final String label;
}

class SkyBody {
  const SkyBody({
    required this.id,
    required this.nameHindi,
    required this.azimuth,
    required this.altitude,
    required this.ra,
    required this.dec,
    required this.distanceAu,
    required this.magnitude,
    required this.retrograde,
  });

  final String id;
  final String nameHindi;
  final double azimuth;
  final double altitude;
  final double ra;
  final double dec;
  final double distanceAu;
  final double magnitude;
  final bool retrograde;

  bool get isAboveHorizon => altitude >= 0;
}

class SkyStar {
  const SkyStar({
    required this.name,
    required this.ra,
    required this.dec,
    required this.magnitude,
    required this.azimuth,
    required this.altitude,
  });

  final String name;
  final double ra;
  final double dec;
  final double magnitude;
  final double azimuth;
  final double altitude;
}

class SkyDeepSkyObject {
  const SkyDeepSkyObject({
    required this.id,
    required this.nameHindi,
    required this.nameEn,
    required this.kindHindi,
    required this.ra,
    required this.dec,
    required this.magnitude,
    required this.azimuth,
    required this.altitude,
  });

  final String id;
  final String nameHindi;
  final String nameEn;
  final String kindHindi;
  final double ra;
  final double dec;
  final double magnitude;
  final double azimuth;
  final double altitude;
}

class SkyFrame {
  const SkyFrame({
    required this.utc,
    required this.latitude,
    required this.longitude,
    required this.ayanamsa,
    required this.lstHours,
    required this.lagnaAzimuth,
    required this.lagnaAltitude,
    required this.lagnaLongitude,
    required this.bodies,
    required this.stars,
    required this.ecliptic,
    required this.eclipticNorth,
    required this.eclipticSouth,
    required this.rashiMarks,
    this.deepSkyObjects = const <SkyDeepSkyObject>[],
  });

  final DateTime utc;
  final double latitude;
  final double longitude;
  final double ayanamsa;
  final double lstHours;
  final double lagnaAzimuth;
  final double lagnaAltitude;
  final double lagnaLongitude;
  final List<SkyBody> bodies;
  final List<SkyStar> stars;
  final List<SkyPoint> ecliptic;
  final List<SkyPoint> eclipticNorth;
  final List<SkyPoint> eclipticSouth;
  final List<SkyMarker> rashiMarks;
  final List<SkyDeepSkyObject> deepSkyObjects;
}
