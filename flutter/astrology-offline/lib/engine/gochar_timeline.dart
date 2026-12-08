// NASVEN Jyotish — live gochar timeline.

import 'package:flutter/foundation.dart';

import 'chart_calculator.dart';
import 'constants.dart';
import 'ephemeris.dart';
import 'lagna.dart';

const List<String> kGocharBodies = <String>[
  'lagna', 'sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn', 'rahu', 'ketu',
];

const Map<String, String> kGocharNamesHindi = <String, String>{
  'lagna': 'लग्न',
  'sun': 'सूर्य',
  'moon': 'चन्द्र',
  'mars': 'मंगल',
  'mercury': 'बुध',
  'jupiter': 'गुरु',
  'venus': 'शुक्र',
  'saturn': 'शनि',
  'rahu': 'राहु',
  'ketu': 'केतु',
};

class GocharFrame {
  const GocharFrame(this.at, this.values);

  final DateTime at;
  final List<double> values;

  double lon(int body) => values[body * 4];
  double gati(int body) => values[body * 4 + 1];
  double shar(int body) => values[body * 4 + 2];
  double sharGati(int body) => values[body * 4 + 3];
}

List<double> computeGocharBatch(Map<String, Object> args) {
  final int startMs = args['startMs'] as int;
  final int stepSeconds = args['stepSeconds'] as int;
  final int count = args['count'] as int;
  final double latitude = args['latitude'] as double;
  final double longitude = args['longitude'] as double;

  final List<double> out = <double>[];
  for (int i = 0; i < count; i++) {
    final DateTime t = DateTime.fromMillisecondsSinceEpoch(
      startMs + i * stepSeconds * 1000,
      isUtc: true,
    );
    final PlanetPosition lagna = LagnaEngine.calculateLagna(
      utcTime: t,
      latitude: latitude,
      longitude: longitude,
    );
    out.add(lagna.nirayanaLon);
    out.add(lagna.gati);
    out.add(lagna.shar);
    out.add(lagna.sharGati);

    final Map<String, PlanetPosition> planets = EphemerisEngine.calculatePlanets(t);
    for (final String id in kGocharBodies.skip(1)) {
      final PlanetPosition p = planets[id]!;
      out.add(p.nirayanaLon);
      out.add(p.gati);
      out.add(p.shar);
      out.add(p.sharGati);
    }
  }
  return out;
}

class GocharTimeline {
  GocharTimeline({
    this.latitude = 23.1765,
    this.longitude = 75.7885,
    this.stepSeconds = 5,
    this.windowSeconds = 600,
  })  : assert(stepSeconds >= 1, 'stepSeconds must be positive'),
        assert(windowSeconds >= stepSeconds,
            'windowSeconds must cover at least one step');

  final double latitude;
  final double longitude;
  final int stepSeconds;
  final int windowSeconds;

  final List<GocharFrame> _frames = <GocharFrame>[];
  bool _filling = false;

  // Keep the maths safe even in release builds, where asserts are stripped.
  int get _safeStepSeconds => stepSeconds <= 0 ? 1 : stepSeconds;
  int get _stepMs => _safeStepSeconds * 1000;
  int get _frameCount => (windowSeconds ~/ _safeStepSeconds) + 1;

  bool get isFilling => _filling;
  bool get isReady => _frames.length >= 2;

  int secondsAhead(DateTime now) {
    if (_frames.isEmpty) return 0;
    final int ms = _frames.last.at.millisecondsSinceEpoch - now.toUtc().millisecondsSinceEpoch;
    return ms <= 0 ? 0 : ms ~/ 1000;
  }

  Future<void> warmUp() => _fill(DateTime.now().toUtc());

  Future<void> ensureAhead(DateTime now, {int minSecondsAhead = 120}) async {
    if (_filling) return;
    if (_frames.isEmpty) {
      await _fill(now.toUtc());
      return;
    }
    if (secondsAhead(now) <= minSecondsAhead) {
      await _fill(_frames.last.at);
    }
  }

  Future<void> _fill(DateTime fromUtc) async {
    if (_filling) return;
    _filling = true;
    try {
      final int startMs = _frames.isEmpty
          ? fromUtc.millisecondsSinceEpoch
          : _frames.last.at.millisecondsSinceEpoch + _stepMs;
      final List<double> flat = await compute(computeGocharBatch, <String, Object>{
        'startMs': startMs,
        'stepSeconds': stepSeconds,
        'count': _frameCount,
        'latitude': latitude,
        'longitude': longitude,
      });
      final int stride = kGocharBodies.length * 4;
      for (int f = 0; f < flat.length ~/ stride; f++) {
        final DateTime at = DateTime.fromMillisecondsSinceEpoch(startMs + f * _stepMs, isUtc: true);
        if (_frames.isNotEmpty && !at.isAfter(_frames.last.at)) continue;
        _frames.add(GocharFrame(at, flat.sublist(f * stride, (f + 1) * stride)));
      }
      while (_frames.length > _frameCount * 3) {
        _frames.removeAt(0);
      }
    } finally {
      _filling = false;
    }
  }

  ChartPayload? frameAt(DateTime now) {
    if (_frames.length < 2) return null;
    final int ms = now.toUtc().millisecondsSinceEpoch;

    int i = ((ms - _frames.first.at.millisecondsSinceEpoch) / _stepMs).floor();
    if (i < 0) i = 0;
    if (i > _frames.length - 2) i = _frames.length - 2;

    final GocharFrame a = _frames[i];
    final GocharFrame b = _frames[i + 1];
    final int span = b.at.millisecondsSinceEpoch - a.at.millisecondsSinceEpoch;
    final double f = span <= 0
        ? 0.0
        : ((ms - a.at.millisecondsSinceEpoch) / span).clamp(0.0, 1.0);

    final Map<String, PlanetPosition> planets = <String, PlanetPosition>{};
    PlanetPosition? lagna;

    for (int k = 0; k < kGocharBodies.length; k++) {
      final String id = kGocharBodies[k];
      final double lon = _lerpAngle(a.lon(k), b.lon(k), f);
      final double gati = _lerp(a.gati(k), b.gati(k), f);
      final double shar = _lerp(a.shar(k), b.shar(k), f);
      final double sharGati = _lerp(a.sharGati(k), b.sharGati(k), f);

      final PlanetPosition pos = PlanetPosition.fromLongitude(
        id: id,
        nameHindi: kGocharNamesHindi[id]!,
        nirayanaLon: lon,
        shar: shar,
        sharDisha: _disha(shar),
        gati: gati,
        gatiType: _gatiType(id, gati),
        gatiLabel: _gatiLabel(id, gati),
        sharGati: sharGati,
        sharGatiDisha: _disha(sharGati),
      );
      if (id == 'lagna') {
        lagna = pos;
      } else {
        planets[id] = pos;
      }
    }

    return ChartCalculator.buildD1FromPositions(
      lagna: lagna!,
      planets: planets,
      utcTime: now.toUtc(),
    );
  }

  static double _lerp(double a, double b, double f) => a + (b - a) * f;

  static double _lerpAngle(double a, double b, double f) {
    double delta = b - a;
    if (delta > 180) delta -= 360;
    if (delta < -180) delta += 360;
    final double v = a + delta * f;
    return v % 360 < 0 ? v % 360 + 360 : v % 360;
  }

  static String _disha(double value) =>
      value.abs() < 0.001 ? 'सम' : (value > 0 ? 'उत्तर' : 'दक्षिण');

  static String _gatiType(String id, double gati) {
    if (id == 'sun' || id == 'moon' || id == 'lagna') return 'मार्गी';
    if (gati < -0.005) return 'वक्री';
    if (gati.abs() <= 0.005) return 'स्थिर';
    return 'मार्गी';
  }

  static String _gatiLabel(String id, double gati) {
    if (id == 'lagna') return 'सम';
    final double mean = planetMeanSpeedDegPerDay[id] ?? 1.0;
    final double ratio = gati.abs() / mean;
    if (ratio > 1.5) return 'अतिचारी';
    if (ratio > 1.1) return 'शीघ्र';
    if (ratio < 0.9) return 'मंद';
    return 'सम';
  }
}
