// Vedic Panchang engine: Tithi, Nakshatra, Yoga, Karana, Vaar, Sunrise/Sunset.
// NASVEN Jyotish Offline. 100% offline pure Dart.

import 'dart:math' as math;


import 'ayanamsa.dart';
import 'constants.dart';
import 'ephemeris.dart';
import 'moon_times.dart';

class PanchangDetail {
  const PanchangDetail({
    required this.tithiIndex,
    required this.tithiName,
    required this.paksha,
    required this.tithiNumber,
    required this.tithiProgressPercent,
    required this.nakshatraIndex,
    required this.nakshatraName,
    required this.pada,
    required this.nakshatraLord,
    required this.yogaIndex,
    required this.yogaName,
    required this.karanaIndex,
    required this.karanaName,
    required this.vaarName,
    required this.sunriseTime,
    required this.sunsetTime,
    this.moonriseTime = '',
    this.moonsetTime = '',
    this.tithiEndsAt,
    this.nakshatraEndsAt,
    this.tithiEndLabel = '',
    this.nakshatraEndLabel = '',
  });

  final int tithiIndex; // 0..29
  final String tithiName;
  final String paksha; // 'शुक्ल' or 'कृष्ण'
  final int tithiNumber; // 1..15
  final double tithiProgressPercent;

  final int nakshatraIndex; // 1..27
  final String nakshatraName;
  final int pada; // 1..4
  final String nakshatraLord;

  final int yogaIndex; // 1..27
  final String yogaName;

  final int karanaIndex; // 1..60
  final String karanaName;

  final String vaarName;
  final String sunriseTime; // "HH:MM"
  final String sunsetTime; // "HH:MM"

  /// Moonrise/moonset on the local civil date of this reading, "HH:MM"
  /// local. Empty when the event does not occur that civil day (the Moon
  /// rises ~50 minutes later each day, so some days have none).
  final String moonriseTime;
  final String moonsetTime;

  /// Instants (UTC) when the current tithi / nakshatra ends.
  final DateTime? tithiEndsAt;
  final DateTime? nakshatraEndsAt;

  /// Those instants formatted in this reading's zone ("02:22" or
  /// "कल 02:22" when they fall on the next civil day), for display.
  final String tithiEndLabel;
  final String nakshatraEndLabel;

  Map<String, Object?> toJson() => <String, Object?>{
    'tithi': {
      'index': tithiIndex + 1,
      'name': tithiName,
      'paksha': paksha,
      'number': tithiNumber,
      'progress_percent': double.parse(tithiProgressPercent.toStringAsFixed(2)),
    },
    'nakshatra': {
      'index': nakshatraIndex,
      'name': nakshatraName,
      'pada': pada,
      'lord': nakshatraLord,
    },
    'yoga': {'index': yogaIndex, 'name': yogaName},
    'karana': {'index': karanaIndex, 'name': karanaName},
    'vaar': vaarName,
    'timing': {
      'sunrise': sunriseTime,
      'sunset': sunsetTime,
      'moonrise': moonriseTime,
      'moonset': moonsetTime,
      'tithi_ends_at': tithiEndsAt?.toIso8601String(),
      'nakshatra_ends_at': nakshatraEndsAt?.toIso8601String(),
    },
  };
}

class PanchangEngine {
  const PanchangEngine._();

  /// Calculates complete Vedic Panchang for [utcTime] at [latitude] and [longitude].
  static PanchangDetail calculatePanchang({
    required DateTime utcTime,
    required double latitude,
    required double longitude,
    double tzOffsetHours = 5.5,
  }) {
    final Map<String, PlanetPosition> planets = EphemerisEngine.calculatePlanets(utcTime);
    final double sunNirayana = planets['sun']!.nirayanaLon;
    final double moonNirayana = planets['moon']!.nirayanaLon;

    // 1. Tithi (12° difference between Moon and Sun)
    final double tithiDiff = normalizeAngle(moonNirayana - sunNirayana);
    final int tithiIdx = (tithiDiff / degPerTithi).floor().clamp(0, 29);
    final String paksha = tithiIdx < 15 ? 'शुक्ल' : 'कृष्ण';
    final int tithiNumInPaksha = (tithiIdx % 15) + 1;
    final double tithiProgress = ((tithiDiff % degPerTithi) / degPerTithi) * 100.0;

    // 2. Nakshatra & Pada
    final int nakIdx = (moonNirayana / degPerNakshatra).floor().clamp(0, 26);
    final int pada = (((moonNirayana % degPerNakshatra) / degPerPada).floor() % 4) + 1;

    // 3. Nitya Yoga (Sun longitude + Moon longitude)
    final double yogaSum = normalizeAngle(sunNirayana + moonNirayana);
    final int yogaIdx = (yogaSum / degPerNakshatra).floor().clamp(0, 26);

    // 4. Karana (6° difference = half tithi, 60 in a lunar month)
    final int karanaIdx = (tithiDiff / degPerKarana).floor().clamp(0, 59);
    final String karanaName = _resolveKaranaName(karanaIdx);

    // 5. Vaar (Weekday) — the classical vaar runs sunrise to sunrise, so an
    // instant between local midnight and sunrise still belongs to the
    // previous civil weekday. (Sunday=0, Monday=1 ... Saturday=6.)
    final DateTime localTime = utcTime.add(Duration(minutes: (tzOffsetHours * 60).round()));
    final _SunTimes sunTimes = _calculateSunriseSunset(
      localTime: localTime,
      latitude: latitude,
      longitude: longitude,
      tzOffsetHours: tzOffsetHours,
    );
    int vaarIdx = localTime.weekday % 7;
    final DateTime? sunriseWall = _parseHHMM(localTime, sunTimes.sunrise);
    if (sunriseWall != null && localTime.isBefore(sunriseWall)) {
      vaarIdx = (vaarIdx + 6) % 7;
    }

    final MoonTimes moonTimes = moonRiseSet(
      utcTime: utcTime,
      latitude: latitude,
      longitude: longitude,
      tzOffsetHours: tzOffsetHours,
    );
    final DateTime? tithiEnd = nextLongitudeBoundary(
      from: utcTime,
      at: (DateTime u) => moonElongationAt(u),
      target: ((tithiDiff / degPerTithi).floor() + 1) * degPerTithi,
      wrap: 360,
    );
    final DateTime? nakEnd = nextLongitudeBoundary(
      from: utcTime,
      at: (DateTime u) => moonSayanaLonAt(u),
      // Nakshatra boundaries sit at multiples of 13.333° in the NIRAYANA
      // frame; at() returns sayana longitude, so the target is the next
      // nirayana boundary shifted by the ayanamsa into the sayana frame.
      target: ((moonNirayana / degPerNakshatra).floor() + 1) * degPerNakshatra +
          calculateLahiriAyanamsaFromUtc(utcTime),
      wrap: 360,
    );

    return PanchangDetail(
      tithiIndex: tithiIdx,
      tithiName: tithiNamesHindi[tithiIdx],
      paksha: paksha,
      tithiNumber: tithiNumInPaksha,
      tithiProgressPercent: tithiProgress,
      nakshatraIndex: nakIdx + 1,
      nakshatraName: nakshatraNamesHindi[nakIdx],
      pada: pada,
      nakshatraLord: nakshatraLordsHindi[nakIdx % 9],
      yogaIndex: yogaIdx + 1,
      yogaName: yogaNamesHindi[yogaIdx],
      karanaIndex: karanaIdx + 1,
      karanaName: karanaName,
      vaarName: vaarNamesHindi[vaarIdx],
      sunriseTime: sunTimes.sunrise,
      sunsetTime: sunTimes.sunset,
      moonriseTime: moonTimes.rise,
      moonsetTime: moonTimes.set,
      tithiEndsAt: tithiEnd,
      nakshatraEndsAt: nakEnd,
      tithiEndLabel: formatEndLabel(tithiEnd, utcTime, tzOffsetHours),
      nakshatraEndLabel: formatEndLabel(nakEnd, utcTime, tzOffsetHours),
    );
  }


  /// Karana name for a 0-based half-tithi index (0..59). Public for tests.
  static String karanaNameAt(int karanaIndex) =>
      _resolveKaranaName(karanaIndex.clamp(0, 59));

  /// Wall-clock fields (year..minute) in a zone with UTC offset
  /// [tzOffsetHours] as the corresponding UTC instant.
  ///
  /// This MUST go through DateTime.utc on the fields: constructing a local
  /// DateTime and subtracting the offset double-counts on devices whose
  /// zone equals the target zone (the common Indian case) — the instant
  /// silently shifts hours earlier, which is exactly how the panchang
  /// page came to show the previous tithi. Public for tests.
  static DateTime utcFromWallClock(DateTime wallFields, double tzOffsetHours) {
    final DateTime asUtc = DateTime.utc(
      wallFields.year,
      wallFields.month,
      wallFields.day,
      wallFields.hour,
      wallFields.minute,
      wallFields.second,
    );
    return asUtc.subtract(Duration(minutes: (tzOffsetHours * 60).round()));
  }

  /// Panchang for the classical day, which starts at sunrise: elements
  /// (tithi/nakshatra/yoga/karana) are measured at actual sunrise, not at a
  /// fixed 06:00 stand-in. Two passes — the first finds sunrise for the
  /// date, the second measures the elements there. Falls back to the
  /// 06:00 reading when sunrise cannot be parsed (polar edge cases).
  static PanchangDetail calculateForSunrise({
    required DateTime localDate,
    required double latitude,
    required double longitude,
    double tzOffsetHours = 5.5,
  }) {
    final DateTime localSix =
        DateTime(localDate.year, localDate.month, localDate.day, 6);
    final PanchangDetail first = calculatePanchang(
      utcTime: utcFromWallClock(localSix, tzOffsetHours),
      latitude: latitude,
      longitude: longitude,
      tzOffsetHours: tzOffsetHours,
    );
    final DateTime? sunriseLocal = _parseHHMM(localDate, first.sunriseTime);
    if (sunriseLocal == null) return first;
    return calculatePanchang(
      utcTime: utcFromWallClock(sunriseLocal, tzOffsetHours),
      latitude: latitude,
      longitude: longitude,
      tzOffsetHours: tzOffsetHours,
    );
  }

  /// Wall-clock HH:MM on [day] as a UTC-flagged DateTime holding those
  /// fields (NOT a local instant) — pass through [utcFromWallClock].
  static DateTime? _parseHHMM(DateTime day, String hhmm) {
    final List<String> parts = hhmm.split(':');
    if (parts.length < 2) return null;
    final int? h = int.tryParse(parts[0].trim());
    final int? m = int.tryParse(parts[1].trim());
    if (h == null || m == null) return null;
    return DateTime.utc(day.year, day.month, day.day, h, m);
  }

  static String _resolveKaranaName(int karanaIndex) {
    if (fixedKaranasHindi.containsKey(karanaIndex)) {
      return fixedKaranasHindi[karanaIndex]!;
    }
    final int movableIdx = (karanaIndex - 1) % 7;
    return movableKaranasHindi[movableIdx];
  }

  /// Sunrise/sunset HH:MM for a local civil date, without the full panchang.
  /// Used for tomorrow's sunrise, which fixes the classical night-hour
  /// length for the 12 night horas.
  static (String, String) sunTimesForDate({
    required DateTime localDate,
    required double latitude,
    required double longitude,
    required double tzOffsetHours,
  }) {
    final _SunTimes times = _calculateSunriseSunset(
      localTime: DateTime.utc(localDate.year, localDate.month, localDate.day),
      latitude: latitude,
      longitude: longitude,
      tzOffsetHours: tzOffsetHours,
    );
    return (times.sunrise, times.sunset);
  }

  static _SunTimes _calculateSunriseSunset({
    required DateTime localTime,
    required double latitude,
    required double longitude,
    required double tzOffsetHours,
  }) {
    final int dayOfYear = _dayOfYear(localTime);
    final double latRad = (latitude * math.pi) / 180.0;

    // Fractional year in radians
    final double gamma = ((2 * math.pi) / 365.0) * (dayOfYear - 1 + (12.0 - 12.0) / 24.0);

    // Equation of time in minutes
    final double eqTime = 229.18 * (0.000075 +
        0.001868 * math.cos(gamma) -
        0.032077 * math.sin(gamma) -
        0.014615 * math.cos(2 * gamma) -
        0.040849 * math.sin(2 * gamma));

    // Solar declination in radians
    final double decl = 0.006918 -
        0.399912 * math.cos(gamma) +
        0.070257 * math.sin(gamma) -
        0.006758 * math.cos(2 * gamma) +
        0.000907 * math.sin(2 * gamma) -
        0.002697 * math.cos(3 * gamma) +
        0.00148 * math.sin(3 * gamma);

    // Zenith 90.8333° (atmospheric refraction 34' + solar semidiameter 16')
    const double zenithRad = (90.8333 * math.pi) / 180.0;

    final double cosH = (math.cos(zenithRad) - math.sin(latRad) * math.sin(decl)) /
        (math.cos(latRad) * math.cos(decl));

    if (cosH > 1.0) return const _SunTimes('00:00', '00:00'); // Polar night
    if (cosH < -1.0) return const _SunTimes('00:00', '23:59'); // Midnight sun

    final double haDeg = (math.acos(cosH) * 180.0) / math.pi;

    // Solar transit in minutes from midnight UTC
    final double solarNoonUtcMins = 720.0 - (4.0 * longitude) - eqTime;
    final double sunriseUtcMins = solarNoonUtcMins - (4.0 * haDeg);
    final double sunsetUtcMins = solarNoonUtcMins + (4.0 * haDeg);

    final String sunrise = _formatMinsToLocalTime(sunriseUtcMins, tzOffsetHours);
    final String sunset = _formatMinsToLocalTime(sunsetUtcMins, tzOffsetHours);

    return _SunTimes(sunrise, sunset);
  }

  static int _dayOfYear(DateTime date) {
    // Field-based (zone-safe): date's fields are wall-clock fields here.
    final DateTime asUtc = DateTime.utc(date.year, date.month, date.day);
    return asUtc.difference(DateTime.utc(date.year, 1, 1)).inDays + 1;
  }

  static String _formatMinsToLocalTime(double utcMins, double tzOffsetHours) {
    // Round the total first: rounding the minute part alone turned
    // 10:59.7 into 10:00 (hour never carried).
    int totalMins = (utcMins + (tzOffsetHours * 60.0)).round();
    totalMins = ((totalMins % 1440) + 1440) % 1440;

    final int hours = totalMins ~/ 60;
    final int mins = totalMins % 60;

    final String hStr = hours.toString().padLeft(2, '0');
    final String mStr = mins.toString().padLeft(2, '0');
    return '$hStr:$mStr';
  }
}


class _SunTimes {
  const _SunTimes(this.sunrise, this.sunset);
  final String sunrise;
  final String sunset;
}
