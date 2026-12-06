// Chart freshness law.
//
// A stored chart is a cache of a computation, and a computation belongs to the
// engine build that produced it. When the engine changes, an old row must never
// be served as if it were current: the astrologer may already have printed that
// report and handed it to a client.
//
// Pure Dart, no Flutter import, so the rule is testable without a device.

import 'constants.dart';

/// What to do with a stored chart row.
enum ChartDecision {
  /// Same engine build — the stored payload is safe to show again.
  reuse,

  /// Different engine build — mark stale and compute again.
  recompute,
}

class ChartFreshness {
  const ChartFreshness._();

  /// The engine build every chart is stamped with (see `constants.dart`).
  static const String currentEngineVersion = engineVersion;

  /// A row is fresh only when it was produced by the exact current build.
  ///
  /// Equality, not ordering: a downgrade is as unsafe as an upgrade, because
  /// either way the numbers in the payload were made by other code.
  static bool isFresh(String storedEngineVersion) =>
      storedEngineVersion == currentEngineVersion;

  static ChartDecision decide(String storedEngineVersion) =>
      isFresh(storedEngineVersion) ? ChartDecision.reuse : ChartDecision.recompute;
}
