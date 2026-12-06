// A month of panchang, computed off the UI thread.
//
// `PanchangCalendarScreen` used to loop over 28–31 days on the main isolate,
// which meant a visible pause on a low-end phone. This top-level function is
// handed to `compute` instead; the arguments and result are plain sendable
// maps, so no Flutter object crosses the isolate boundary.

import 'panchang.dart';

List<Map<String, Object>> computeMonthPanchang(Map<String, Object> args) {
  final int year = args['year'] as int;
  final int month = args['month'] as int;
  final double lat = (args['lat'] as num).toDouble();
  final double lon = (args['lon'] as num).toDouble();
  final double tz = (args['tz'] as num).toDouble();

  final int days = DateTime(year, month + 1, 0).day;
  final List<Map<String, Object>> rows = <Map<String, Object>>[];

  for (int day = 1; day <= days; day++) {
    final DateTime local = DateTime(year, month, day, 6);
    final DateTime utc = local.subtract(Duration(minutes: (tz * 60).round()));
    final PanchangDetail p = PanchangEngine.calculatePanchang(
      utcTime: utc,
      latitude: lat,
      longitude: lon,
      tzOffsetHours: tz,
    );
    rows.add(<String, Object>{
      'day': day,
      'tithi': '${p.paksha} ${p.tithiName}',
      'nakshatra': p.nakshatraName,
      'vaar': p.vaarName,
    });
  }

  return rows;
}
