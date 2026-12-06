// When a saved chart must be thrown away.
//
// A chart is a cache of the client's birth data. If the astrologer corrects a
// date, time, timezone or coordinate, the cached payload no longer describes
// the client and must not be shown again. This rule lives in a pure-Dart file
// so it can be tested without a database.

class ChartInvalidation {
  const ChartInvalidation._();

  /// The columns a chart actually depends on. `place_name` is deliberately
  /// absent: it is a label, while `lat`/`lon` carry the astronomy.
  static const List<String> birthFields = <String>[
    'dob',
    'tob',
    'tz_offset',
    'lat',
    'lon',
  ];

  /// True when a client edit changed any birth field.
  static bool birthFieldsChanged(
    Map<String, Object?> before,
    Map<String, Object?> after,
  ) {
    for (final String field in birthFields) {
      if (_differs(before[field], after[field])) return true;
    }
    return false;
  }

  static bool _differs(Object? a, Object? b) {
    // SQLite returns int for a whole-number REAL, so 23 and 23.0 are equal.
    if (a is num && b is num) return a.toDouble() != b.toDouble();
    return a != b;
  }
}
