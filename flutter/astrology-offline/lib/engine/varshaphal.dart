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
    DateTime lo = start.subtract(const Duration(days: 200));
    DateTime hi = start.add(const Duration(days: 200));

    double delta(DateTime t) {
      final Map<String, PlanetPosition> planets = EphemerisEngine.calculatePlanets(t);
      double d = planets['sun']!.nirayanaLon - natalSunLon;
      if (d > 180) d -= 360;
      if (d < -180) d += 360;
      return d;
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
