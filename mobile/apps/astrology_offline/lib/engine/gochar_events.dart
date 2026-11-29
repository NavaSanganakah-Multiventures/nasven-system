// गोचर कैलेंडर — when do the grahas change rashi or turn vakri?
//
// The scan walks the sky one day at a time (one ephemeris call per day, all nine
// grahas read from it), then bisects each detected change down to the hour. A
// year of events costs a few hundred ephemeris calls, so it runs in an isolate.

import 'ephemeris.dart';

class GocharEvent {
  const GocharEvent({
    required this.atUtc,
    required this.grahaId,
    required this.grahaHindi,
    required this.kind,
    required this.detail,
  });

  final DateTime atUtc;
  final String grahaId;
  final String grahaHindi;

  /// 'राशि परिवर्तन' | 'वक्री' | 'मार्गी' | 'संक्रांति'
  final String kind;
  final String detail;

  int get tone => switch (kind) {
        'वक्री' => 2,
        'मार्गी' => 1,
        'संक्रांति' => 1,
        _ => 0,
      };
}

const List<String> _scanGrahas = <String>[
  'sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn', 'rahu', 'ketu',
];

const Map<String, String> _namesHindi = <String, String>{
  'sun': 'सूर्य', 'moon': 'चन्द्र', 'mars': 'मंगल', 'mercury': 'बुध',
  'jupiter': 'गुरु', 'venus': 'शुक्र', 'saturn': 'शनि', 'rahu': 'राहु', 'ketu': 'केतु',
};

class GocharScanArgs {
  const GocharScanArgs({required this.fromMs, required this.days});

  final int fromMs;
  final int days;
}

/// Runs in an isolate.
List<GocharEvent> scanGocharEvents(GocharScanArgs args) {
  final DateTime start = DateTime.fromMillisecondsSinceEpoch(args.fromMs, isUtc: true);
  final List<GocharEvent> events = <GocharEvent>[];

  Map<String, PlanetPosition> at(DateTime t) => EphemerisEngine.calculatePlanets(t);

  DateTime previous = start;
  Map<String, PlanetPosition> previousPlanets = at(start);

  for (int d = 1; d <= args.days; d++) {
    final DateTime current = start.add(Duration(days: d));
    final Map<String, PlanetPosition> currentPlanets = at(current);

    for (final String id in _scanGrahas) {
      final PlanetPosition? a = previousPlanets[id];
      final PlanetPosition? b = currentPlanets[id];
      if (a == null || b == null) continue;

      // राशि परिवर्तन
      if (a.rashi != b.rashi) {
        final DateTime when = _bisect(previous, current, (DateTime t) {
          final PlanetPosition p = at(t)[id]!;
          return p.rashi == a.rashi ? -1.0 : 1.0;
        });
        events.add(GocharEvent(
          atUtc: when,
          grahaId: id,
          grahaHindi: _namesHindi[id] ?? id,
          kind: id == 'sun' ? 'संक्रांति' : 'राशि परिवर्तन',
          detail: '${a.rashiName} → ${b.rashiName}',
        ));
      }

      // वक्री / मार्गी — only for the grahas that actually turn back
      if (id != 'sun' && id != 'moon' && id != 'rahu' && id != 'ketu') {
        final bool wasForward = a.gati >= 0;
        final bool isForward = b.gati >= 0;
        if (wasForward != isForward) {
          final DateTime when = _bisect(previous, current, (DateTime t) {
            final PlanetPosition p = at(t)[id]!;
            final bool forward = p.gati >= 0;
            return forward == wasForward ? -1.0 : 1.0;
          });
          events.add(GocharEvent(
            atUtc: when,
            grahaId: id,
            grahaHindi: _namesHindi[id] ?? id,
            kind: wasForward ? 'वक्री' : 'मार्गी',
            detail: wasForward ? '${b.rashiName} में वक्री' : '${b.rashiName} में मार्गी',
          ));
        }
      }
    }

    previous = current;
    previousPlanets = currentPlanets;
  }

  events.sort((GocharEvent a, GocharEvent b) => a.atUtc.compareTo(b.atUtc));
  return events;
}

/// Finds the moment where `probe` changes sign, to the nearest ~15 minutes.
DateTime _bisect(DateTime lo, DateTime hi, double Function(DateTime) probe) {
  DateTime a = lo;
  DateTime b = hi;
  for (int i = 0; i < 8; i++) {
    final DateTime mid = a.add(Duration(milliseconds: b.difference(a).inMilliseconds ~/ 2));
    if (probe(mid) < 0) {
      a = mid;
    } else {
      b = mid;
    }
  }
  return a;
}

/// Human label for a scan span.
String spanLabel(int days) => days >= 360 ? '1 वर्ष' : '${(days / 30).round()} माह';
