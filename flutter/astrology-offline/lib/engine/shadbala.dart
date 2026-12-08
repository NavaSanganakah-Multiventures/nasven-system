// षड्बल — the six sources of graha strength, in shashtiamsas (60 = 1 रूप).
//
// This is a working implementation of the classical scheme: स्थान (position),
// दिग् (direction), काल (time), चेष्टा (motion), नैसर्गिक (natural) and दृक्
// (aspect). Still simplified in two stated places (Dec 2026 audit): the
// saptavargaja/kendradi blend inside स्थान, and काल's tribhaga/abda/masa/
// vara/hora sub-components.
//
// The required minima are the classical BPHS values expressed on this
// simplified scale: BPHS assumes roughly an 8-rūpa maximum, while the six
// capped components here top out at 5.6–6.5 rūpa per graha, so the *relative*
// demand is preserved instead of asking for 6.5 out of a 6.5 ceiling.

import 'dart:math' as math;

import 'ayanamsa.dart';
import 'ephemeris.dart';
import 'chart_calculator.dart';
import 'constants.dart';

class BalaRow {
  const BalaRow({
    required this.id,
    required this.grahaHindi,
    required this.sthana,
    required this.dig,
    required this.kala,
    required this.cheshta,
    required this.naisargika,
    required this.drik,
    required this.required,
  });

  final String id;
  final String grahaHindi;
  final double sthana;
  final double dig;
  final double kala;
  final double cheshta;
  final double naisargika;
  final double drik;

  /// Minimum required strength in रूप, scaled to this implementation.
  final double required;

  double get total => sthana + dig + kala + cheshta + naisargika + drik;
  double get rupas => total / 60.0;
  bool get isStrong => rupas >= required;
}

class ShadbalaResult {
  const ShadbalaResult({required this.rows, required this.strongest, required this.weakest});

  final List<BalaRow> rows;
  final String strongest;
  final String weakest;
}

class ShadbalaEngine {
  const ShadbalaEngine._();

  static const double _deg = math.pi / 180.0;
  static const double _rad = 180.0 / math.pi;

  static const List<String> _order = <String>[
    'sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn',
  ];

  /// Classical BPHS minima in रूप, on the classical ~8-rūpa scale.
  static const Map<String, double> _bphsMinima = <String, double>{
    'sun': 6.5, 'moon': 6.0, 'mars': 5.0, 'mercury': 7.0,
    'jupiter': 6.5, 'venus': 5.5, 'saturn': 5.0,
  };

  /// This implementation's total ceiling: स्थान, दिग्, चेष्टा and नैसर्गिक are
  /// capped at 60 each, काल at 120 (nathonnatha + paksha/ayana), दृक् at +30.
  static double _maxTotal(String id) =>
      60 * 3 + 120 + (naisargika[id] ?? 0) + 30;

  /// Required minima, rescaled so the classical relative demand is reachable
  /// (the old absolute 6.5–7.0 out of a 5.5 ceiling could never be met).
  static final Map<String, double> requiredRupas = <String, double>{
    for (final String id in _order)
      id: _bphsMinima[id]! / 8.0 * (_maxTotal(id) / 60.0),
  };

  /// Exact exaltation longitudes (sidereal degrees).
  static const Map<String, double> exaltation = <String, double>{
    'sun': 10.0, 'moon': 33.0, 'mars': 298.0, 'mercury': 165.0,
    'jupiter': 95.0, 'venus': 357.0, 'saturn': 200.0,
  };

  /// The bhava from the lagna where each graha gets full digbala
  /// (Sun/Mars 10th, Moon/Venus 4th, Jupiter/Mercury 1st, Saturn 7th).
  static const Map<String, int> digHouse = <String, int>{
    'sun': 10, 'mars': 10, 'moon': 4, 'venus': 4,
    'jupiter': 1, 'mercury': 1, 'saturn': 7,
  };

  static const Map<String, double> naisargika = <String, double>{
    'sun': 60.0, 'moon': 51.43, 'venus': 42.86, 'jupiter': 34.29,
    'mercury': 25.71, 'mars': 17.14, 'saturn': 8.57,
  };

  /// दिग् बल in shashtiamsas: 60 when [planetRashi] occupies [strongHouse]
  /// from [lagnaRashi], falling linearly to 0 six houses away.
  ///
  /// Digbala is measured from the *bhava* (house from the lagna), not from a
  /// fixed rashi. The old fixed-rashi mapping was only right for an Aries
  /// lagna — i.e. wrong for eleven of the twelve ascendants.
  static double digBalaFor({
    required int planetRashi,
    required int lagnaRashi,
    required int strongHouse,
  }) {
    int house = (planetRashi - lagnaRashi) % 12;
    if (house < 0) house += 12;
    house += 1;
    int d = (house - strongHouse).abs();
    if (d > 6) d = 12 - d;
    return (60.0 - d * 10.0).clamp(0.0, 60.0).toDouble();
  }

  /// [utcTime] is the birth instant the chart was computed for (kala and
  /// cheshta are birth-moment strengths, not today's). [dayBirth] says
  /// whether the birth fell between local sunrise and sunset; when null it
  /// is approximated from the UTC hour (legacy fallback).
  static ShadbalaResult calculate(
    ChartPayload chart, {
    required DateTime utcTime,
    bool? dayBirth,
  }) {
    final List<BalaRow> rows = <BalaRow>[];

    for (final String id in _order) {
      final PlanetPosition? p = chart.planets[id];
      if (p == null) continue;

      // स्थान बल — distance from the debilitation point, plus kendra placement.
      final double exalt = exaltation[id]!;
      final double debil = (exalt + 180) % 360;
      double diff = (p.nirayanaLon - debil).abs() % 360;
      if (diff > 180) diff = 360 - diff;
      final double uccha = diff / 3.0; // 0..60

      final int house = _houseOf(chart, id);
      final double kendra = switch (house) {
        1 || 4 || 7 || 10 => 60.0,
        2 || 5 || 8 || 11 => 30.0,
        _ => 15.0,
      };
      final double sthana = (uccha * 0.6 + kendra * 0.4).clamp(0, 60).toDouble();

      // दिग् बल — 60 in the graha's strong bhava from the lagna, 0 opposite.
      final double dig = digBalaFor(
        planetRashi: p.rashi,
        lagnaRashi: chart.lagnaRashi,
        strongHouse: digHouse[id]!,
      );

      // काल बल — नतोन्नत (day/night) at the birth place/time + पक्ष (or, for
      // the Sun, अयन). Mercury is strong by day and night alike (60 always).
      final bool isDay = dayBirth ?? (utcTime.hour >= 6 && utcTime.hour < 18);
      final bool nightStrong = id == 'moon' || id == 'saturn' || id == 'mars';
      final double nathonnatha = id == 'mercury'
          ? 60.0
          : ((isDay != nightStrong) ? 60.0 : 0.0);

      final PlanetPosition? moon = chart.planets['moon'];
      final PlanetPosition? sun = chart.planets['sun'];
      double kala;
      if (id == 'sun') {
        // Sun's kala counts ayana bala (declination) instead of paksha:
        // full at summer-solstice declination, zero at winter solstice.
        final double sayanaLon =
            p.nirayanaLon + calculateLahiriAyanamsaFromUtc(utcTime);
        final double decl = math.asin(
              math.sin(sayanaLon * _deg) * math.sin(23.44 * _deg),
            ) *
            _rad;
        final double ayana = (decl / 24.0 * 60.0).clamp(0.0, 60.0).toDouble();
        kala = (nathonnatha + ayana).toDouble();
      } else {
        double paksha = 0.0;
        if (moon != null && sun != null) {
          double phase = (moon.nirayanaLon - sun.nirayanaLon) % 360;
          if (phase < 0) phase += 360;
          paksha = (phase / 180.0).clamp(0.0, 1.0) * 60.0;
        }
        // Benefics gain in shukla paksha; malefics in krishna. The old code
        // used the same (benefic) direction for everyone.
        final bool benefic =
            id == 'moon' || id == 'mercury' || id == 'jupiter' || id == 'venus';
        if (!benefic) paksha = 60.0 - paksha;
        kala = (nathonnatha + paksha).toDouble();
      }

      // चेष्टा बल — how fast the graha moves against its mean speed.
      final double mean = planetMeanSpeedDegPerDay[id] ?? 1.0;
      final double ratio = (p.gati.abs() / mean).clamp(0.0, 2.0);
      // Sun/Moon cheshta is 0 here; their motional strength is counted as
      // ayana/paksha inside kala bala (PVR convention above).
      final double cheshta = id == 'sun' || id == 'moon'
          ? 0.0
          : (ratio >= 1 ? 60.0 - (ratio - 1) * 20 : 30.0 + (1 - ratio) * 30).clamp(0, 60).toDouble();

      // दृक् बल — simplified Parashara aspect: full on the 7th, 3/4 on 4th/8th,
      // 1/2 on 5th/9th, 1/4 on 3rd/10th.
      double drik = 0;
      for (final MapEntry<String, PlanetPosition> other in chart.planets.entries) {
        if (other.key == id || other.key == 'lagna') continue;
        int gap = (other.value.rashi - p.rashi) % 12;
        if (gap < 0) gap += 12;
        gap += 1;
        final double factor = switch (gap) {
          7 => 1.0,
          4 || 8 => 0.75,
          5 || 9 => 0.5,
          3 || 10 => 0.25,
          _ => 0.0,
        };
        final bool benefic = other.key == 'jupiter' || other.key == 'venus' || other.key == 'mercury';
        drik += (benefic ? 1 : -1) * factor * 15.0;
      }
      // Drik bala may go negative under net malefic aspect — classical,
      // never clamped to zero (the old +30 shift hid exactly that).
      final double drikClamped = drik.clamp(-30.0, 30.0);

      rows.add(BalaRow(
        id: id,
        grahaHindi: p.nameHindi,
        sthana: sthana,
        dig: dig,
        kala: kala,
        cheshta: cheshta,
        naisargika: naisargika[id] ?? 0,
        drik: drikClamped,
        required: requiredRupas[id]!,
      ));
    }

    rows.sort((BalaRow a, BalaRow b) => b.total.compareTo(a.total));
    return ShadbalaResult(
      rows: rows,
      strongest: rows.isEmpty ? '' : rows.first.grahaHindi,
      weakest: rows.isEmpty ? '' : rows.last.grahaHindi,
    );
  }

  static int _houseOf(ChartPayload chart, String id) {
    for (final MapEntry<int, HouseDetail> h in chart.houses.entries) {
      if (h.value.planets.contains(id)) return h.key;
    }
    return 1;
  }

  /// True when the graha meets its required minimum (scaled).
  static bool isStrong(String id, double rupas) =>
      rupas >= (requiredRupas[id] ?? 5.0);
}
