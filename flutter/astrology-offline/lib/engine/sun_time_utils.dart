// Pure time-of-day parsing and sunrise/sunset window check for birth moments.
// Rule 12 compliant (< 250 lines).

/// Parses `'HH:MM'` or `'HH:MM:SS'` into minutes since midnight (`0..1439`).
int? parseMinutesOfDay(String raw) {
  final List<String> parts = raw.trim().split(':');
  if (parts.length < 2) return null;
  final int? hour = int.tryParse(parts[0].trim());
  final int? minute = int.tryParse(parts[1].trim());
  if (hour == null || minute == null) return null;
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
  return hour * 60 + minute;
}

/// Returns whether [tob] falls in `[sunrise, sunset)` using numeric minutes
/// rather than ASCII string comparison, or `null` when any time cannot be parsed.
bool? isBirthBetweenSunTimes(String tob, String sunrise, String sunset) {
  final int? birth = parseMinutesOfDay(tob);
  final int? rise = parseMinutesOfDay(sunrise);
  final int? set = parseMinutesOfDay(sunset);
  if (birth == null || rise == null || set == null) return null;
  if (set > rise) return birth >= rise && birth < set;
  return birth >= rise || birth < set;
}
