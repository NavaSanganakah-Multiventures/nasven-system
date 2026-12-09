// KP (Krishnamurti Paddhati) sub-lord and prati sub-lord engine.
//
// Each nakshatra (13°20') is split into nine Vimshottari portions, starting
// from the star's own lord. A portion is lordYears/120 of the star span, so
// Ketu opens with 7/120 and Venus follows with 20/120. The prati (sub-sub)
// lord repeats the same division inside the chosen sub. Pure Dart, offline.

import 'constants.dart';

class KpSublord {
  const KpSublord({
    required this.longitude,
    required this.nakshatra,
    required this.nakshatraName,
    required this.pada,
    required this.nakshatraLord,
    required this.subLord,
    required this.subLordStart,
    required this.subLordEnd,
    required this.subLordFraction,
    required this.pratiLord,
    required this.pratiLordStart,
    required this.pratiLordEnd,
  });

  /// Normalised sidereal longitude, 0 <= x < 360.
  final double longitude;

  /// 1-based nakshatra (1..27) and pada (1..4).
  final int nakshatra;
  final String nakshatraName;
  final int pada;
  final String nakshatraLord;

  /// KP उप-स्वामी (sub-lord) and its absolute sidereal span.
  final String subLord;
  final double subLordStart;
  final double subLordEnd;

  /// Progress inside the sub-lord span, 0..1.
  final double subLordFraction;

  /// KP प्रति उप-स्वामी (sub-sub-lord) and its absolute sidereal span.
  final String pratiLord;
  final double pratiLordStart;
  final double pratiLordEnd;

  /// The sub-lord span label, e.g. "0.78°–4.44°".
  String get subLordSpan =>
      '${subLordStart.toStringAsFixed(2)}°–${subLordEnd.toStringAsFixed(2)}°';

  static KpSublord forLongitude(double siderealLon) {
    final double lon = _normalize(siderealLon);
    final int nakIndex = (lon / degPerNakshatra).floor().clamp(0, 26);
    final double nakStart = nakIndex * degPerNakshatra;
    final double offset = lon - nakStart;
    final int starLord = nakIndex % 9;

    final _Portion sub = _portion(offset, degPerNakshatra, starLord);
    final _Portion prati = _portion(offset - sub.start, sub.length, sub.lordIndex);

    final double subStart = nakStart + sub.start;
    final double pratiStart = subStart + prati.start;

    return KpSublord(
      longitude: lon,
      nakshatra: nakIndex + 1,
      nakshatraName: nakshatraNamesHindi[nakIndex],
      pada: (offset / degPerPada).floor().clamp(0, 3) + 1,
      nakshatraLord: nakshatraLordsHindi[starLord],
      subLord: nakshatraLordsHindi[sub.lordIndex],
      subLordStart: subStart,
      subLordEnd: subStart + sub.length,
      subLordFraction: ((offset - sub.start) / sub.length).clamp(0.0, 1.0),
      pratiLord: nakshatraLordsHindi[prati.lordIndex],
      pratiLordStart: pratiStart,
      pratiLordEnd: pratiStart + prati.length,
    );
  }

  /// Finds the Vimshottari portion holding [offset] inside [span].
  ///
  /// Portions run from [startLord] onwards for nine lords; the eighth
  /// (last) portion is returned for any residual floating-point overflow.
  static _Portion _portion(double offset, double span, int startLord) {
    double cursor = 0;
    for (int k = 0; k < 9; k++) {
      final int lordIndex = (startLord + k) % 9;
      final double length = span * vimshottariYears[lordIndex] / vimshottariTotalYears;
      if (offset < cursor + length || k == 8) {
        return _Portion(start: cursor, length: length, lordIndex: lordIndex);
      }
      cursor += length;
    }
    // Unreachable: the loop always returns on k == 8.
    return _Portion(start: cursor, length: 0, lordIndex: startLord);
  }

  static double _normalize(double angle) {
    final double wrapped = angle % 360.0;
    return wrapped < 0 ? wrapped + 360.0 : wrapped;
  }
}

class _Portion {
  const _Portion({
    required this.start,
    required this.length,
    required this.lordIndex,
  });

  /// Offset from the enclosing span's start, in degrees.
  final double start;
  final double length;

  /// Index into [vimshottariYears] / [nakshatraLordsHindi].
  final int lordIndex;
}
