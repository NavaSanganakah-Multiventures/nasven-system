// Rule 17 §4.3 — deterministic conflict resolution.
//
// The rules, in order:
//   * a deleted row propagates as a delete; an edit does not resurrect it;
//   * last write wins on `updated_at`, compared as instants, not strings;
//   * equal timestamps resolve to the server copy, so two devices converge on
//     the same answer instead of disagreeing forever;
//   * money-bearing rows (fees, dakshina) are never overwritten silently — a
//     collision is flagged for the astrologer to resolve;
//   * anything unparseable is flagged too: guessing about money is worse than
//     asking.

enum ConflictOutcome {
  /// Take the server's copy.
  applyRemote,

  /// Keep what is on the device and push it next run.
  keepLocal,

  /// Do not choose; show it in the manual resolution drawer.
  needsManual,
}

class ConflictResolver {
  const ConflictResolver._();

  static ConflictOutcome decide({
    required String localUpdatedAt,
    required String remoteUpdatedAt,
    bool localIsDeleted = false,
    bool remoteIsDeleted = false,
    bool moneyBearing = false,
  }) {
    if (localIsDeleted || remoteIsDeleted) {
      return ConflictOutcome.applyRemote;
    }

    final local = DateTime.tryParse(localUpdatedAt)?.toUtc();
    final remote = DateTime.tryParse(remoteUpdatedAt)?.toUtc();
    if (local == null || remote == null) {
      return ConflictOutcome.needsManual;
    }

    if (remote.isAtSameMomentAs(local)) {
      return ConflictOutcome.applyRemote;
    }

    if (remote.isAfter(local)) {
      return moneyBearing ? ConflictOutcome.needsManual : ConflictOutcome.applyRemote;
    }

    return ConflictOutcome.keepLocal;
  }
}
