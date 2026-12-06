// The sync run itself: push the outbox, pull the delta, resolve each collision.
//
// Storage is behind [SyncQueue] so this file has no SQL in it and the whole run
// can be tested with an in-memory queue and a fake transport.

import '../data/backup_service.dart';
import 'conflict_resolver.dart';
import 'sync_envelope.dart';
import 'sync_transport.dart';

/// Everything the engine needs from local storage.
abstract class SyncQueue {
  Future<List<SyncEnvelope>> pending({required int limit});

  Future<void> markSynced(Iterable<String> ids);

  Future<void> markConflict(Iterable<String> ids);

  /// The bound tenant, or null when the device has no org yet.
  Future<String?> orgId();

  /// Local `updated_at` for the row a remote change refers to, or null when the
  /// device has never seen that row.
  Future<String?> localUpdatedAt(SyncEnvelope remote);

  Future<bool> localIsDeleted(SyncEnvelope remote);

  /// Fees and dakshina: a collision here is never resolved silently.
  Future<bool> isMoneyBearing(SyncEnvelope remote);

  Future<void> applyRemote(SyncEnvelope remote);

  Future<void> flagManual(SyncEnvelope remote);

  Future<String?> lastSyncedAt();

  Future<void> setLastSyncedAt(String value);
}

class SyncRunResult {
  const SyncRunResult({
    this.skipped = false,
    this.reason,
    this.pushed = 0,
    this.pulled = 0,
    this.conflicts = 0,
    this.rejected = 0,
    this.error,
  });

  final bool skipped;
  final String? reason;
  final int pushed;
  final int pulled;
  final int conflicts;
  final int rejected;
  final String? error;

  bool get ok => !skipped && error == null && rejected == 0;
}

class SyncEngine {
  SyncEngine({
    required SyncTransport transport,
    required SyncQueue queue,
    required SyncConfig config,
    int batchSize = 50,
    int maxBatches = 20,
  }) : _transport = transport,
       _queue = queue,
       _config = config,
       _batchSize = batchSize,
       _maxBatches = maxBatches;

  final SyncTransport _transport;
  final SyncQueue _queue;
  final SyncConfig _config;
  final int _batchSize;
  final int _maxBatches;

  Future<SyncRunResult> run() async {
    // Rule 17 §3.2: sync off means ZERO network calls. Not "fewer" — none.
    if (!_config.isSyncEnabled) {
      return const SyncRunResult(skipped: true, reason: 'air-gap: cloud sync is off');
    }

    final orgId = await _queue.orgId();
    if (orgId == null || orgId.isEmpty) {
      return const SyncRunResult(skipped: true, reason: 'no organization bound to this device');
    }

    var pushed = 0;
    var rejected = 0;
    var pulled = 0;
    var conflicts = 0;

    try {
      for (var batch = 0; batch < _maxBatches; batch++) {
        final pending = await _queue.pending(limit: _batchSize);
        if (pending.isEmpty) break;

        final result = await _transport.push(orgId: orgId, changes: pending);
        if (result.accepted.isNotEmpty) {
          await _queue.markSynced(result.accepted);
          pushed += result.accepted.length;
        }
        if (result.rejected.isNotEmpty) {
          await _queue.markConflict(result.rejected);
          rejected += result.rejected.length;
        }
        // No accepted rows means no progress: stop instead of spinning.
        if (result.accepted.isEmpty) break;
      }

      final delta = await _transport.pull(orgId: orgId, since: await _queue.lastSyncedAt());

      for (final remote in delta.changes) {
        final localUpdatedAt = await _queue.localUpdatedAt(remote);
        if (localUpdatedAt == null) {
          await _queue.applyRemote(remote);
          pulled++;
          continue;
        }

        final outcome = ConflictResolver.decide(
          localUpdatedAt: localUpdatedAt,
          remoteUpdatedAt: remote.updatedAt,
          localIsDeleted: await _queue.localIsDeleted(remote),
          remoteIsDeleted: remote.isDeleted,
          moneyBearing: await _queue.isMoneyBearing(remote),
        );

        switch (outcome) {
          case ConflictOutcome.applyRemote:
            await _queue.applyRemote(remote);
            pulled++;
          case ConflictOutcome.keepLocal:
            break; // it is already PENDING locally; the next run pushes it
          case ConflictOutcome.needsManual:
            await _queue.flagManual(remote);
            conflicts++;
        }
      }

      final serverTime = delta.serverTime;
      if (serverTime != null) {
        await _queue.setLastSyncedAt(serverTime);
      }

      return SyncRunResult(
        pushed: pushed,
        pulled: pulled,
        conflicts: conflicts,
        rejected: rejected,
      );
    } on SyncTransportException catch (error) {
      // Whatever was already acknowledged stays acknowledged; the rest remains
      // PENDING and is retried next run.
      return SyncRunResult(
        pushed: pushed,
        pulled: pulled,
        conflicts: conflicts,
        rejected: rejected,
        error: error.message,
      );
    }
  }
}
