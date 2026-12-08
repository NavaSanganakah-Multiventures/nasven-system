// वर्षफल — the annual (solar return) chart.

import 'chart_calculator.dart';
import 'constants.dart';
import 'ephemeris.dart';

class VarshaphalResult {
  const VarshaphalResult({
    required this.returnUtc,
    required this.chart,
    required this.sunLongitude,
    required this.yearNumber,
  });

  final DateTime returnUtc;
  final ChartPayload chart;
  final double sunLongitude;
  final int yearNumber;
}

class VarshaphalEngine {
  const VarshaphalEngine._();

  static VarshaphalResult calculate({
    required DateTime birthUtc,
    required double natalSunLon,
    required double latitude,
    required double longitude,
    DateTime? around,
  }) {
    final DateTime start = around ?? DateTime.now().toUtc();

    double delta(DateTime t) {
      final Map<String, PlanetPosition> planets = EphemerisEngine.calculatePlanets(t);
      double d = planets['sun']!.nirayanaLon - natalSunLon;
      if (d > 180) d -= 360;
      if (d < -180) d += 360;
      return d;
    }

    // Find the most recent solar return — the one that started the running
    // varshaphal year. The wrapped delta changes sign both at the return (0°)
    // and at the opposition (180°), and a ±200-day bracket can contain two
    // returns, so the old bisection could converge on the wrong year. Pick
    // the sample with the smallest angular distance over the last 370 days
    // (exactly one return lies in that window) and bisect inside a ±5-day
    // bracket, where the wrapped delta is monotone.
    final DateTime scanStart = start.subtract(const Duration(days: 370));
    DateTime best = scanStart;
    double bestAbs = double.infinity;
    for (int i = 0; i <= 74; i++) {
      final DateTime t = scanStart.add(Duration(days: 5 * i));
      final double abs = delta(t).abs();
      if (abs < bestAbs) {
        bestAbs = abs;
        best = t;
      }
    }
    DateTime lo = best.subtract(const Duration(days: 5));
    DateTime hi = best.add(const Duration(days: 5));
    if (bestAbs > 10) {
      // Defensive: no near-return sample. Fall back to the old window.
      lo = start.subtract(const Duration(days: 182));
      hi = start.add(const Duration(days: 182));
    }

    for (int i = 0; i < 60; i++) {
      final DateTime mid = lo.add(Duration(milliseconds: hi.difference(lo).inMilliseconds ~/ 2));
      if (delta(mid) > 0) {
        hi = mid;
      } else {
        lo = mid;
      }
    }
    final DateTime returnUtc = lo.add(Duration(milliseconds: hi.difference(lo).inMilliseconds ~/ 2));

    final ChartPayload chart = ChartCalculator.computeChart(
      type: ChartType.d1,
      utcTime: returnUtc,
      latitude: latitude,
      longitude: longitude,
    );

    final int years = (returnUtc.difference(birthUtc).inDays / 365.2425).round().clamp(1, 120);
    return VarshaphalResult(
      returnUtc: returnUtc,
      chart: chart,
      sunLongitude: natalSunLon,
      yearNumber: years,
    );
  }

  static String sunLongitudeLabel(double lon) {
    final int rashi = (lon / degPerRashi).floor() % 12;
    final double deg = lon % degPerRashi;
    return '${rashiNamesHindi[rashi]} ${deg.toStringAsFixed(2)}°';
  }
}
