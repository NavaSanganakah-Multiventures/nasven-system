// The sync run: air-gap silence, batching, retries, and what happens to each
// kind of collision. No database, no network — a fake transport and an
// in-memory queue stand in for both.

import 'package:flutter_test/flutter_test.dart';
import 'package:nasven_astrology_offline/data/backup_service.dart';
import 'package:nasven_astrology_offline/sync/sync_engine.dart';
import 'package:nasven_astrology_offline/sync/sync_envelope.dart';
import 'package:nasven_astrology_offline/sync/sync_transport.dart';

SyncEnvelope row(String id, {String updatedAt = '2026-11-22T05:00:00Z', bool deleted = false}) =>
    SyncEnvelope(
      id: id,
      table: 'clients',
      orgId: 'org-1',
      createdAt: '2026-11-01T05:00:00Z',
      updatedAt: updatedAt,
      payload: const {'name': 'Test Jataka'},
      isDeleted: deleted,
    );

class FakeQueue implements SyncQueue {
  FakeQueue({List<SyncEnvelope>? pending, this.org = 'org-1'})
    : _pending = [...?pending];

  final List<SyncEnvelope> _pending;
  final String? org;
  final Map<String, String> localUpdatedAtById = {};
  final Set<String> localDeleted = {};
  final Set<String> moneyTables = {};
  final List<SyncEnvelope> applied = [];
  final List<SyncEnvelope> flagged = [];
  final List<String> synced = [];
  final List<String> conflicted = [];
  String? _lastSyncedAt;

  @override
  Future<List<SyncEnvelope>> pending({required int limit}) async =>
      _pending.take(limit).toList();

  @override
  Future<void> markSynced(Iterable<String> ids) async {
    for (final id in ids) {
      synced.add(id);
      _pending.removeWhere((e) => e.id == id);
    }
  }

  @override
  Future<void> markConflict(Iterable<String> ids) async {
    conflicted.addAll(ids);
    for (final id in ids) {
      _pending.removeWhere((e) => e.id == id);
    }
  }

  @override
  Future<String?> orgId() async => org;

  @override
  Future<String?> localUpdatedAt(SyncEnvelope remote) async => localUpdatedAtById[remote.id];

  @override
  Future<bool> localIsDeleted(SyncEnvelope remote) async => localDeleted.contains(remote.id);

  @override
  Future<bool> isMoneyBearing(SyncEnvelope remote) async => moneyTables.contains(remote.table);

  @override
  Future<void> applyRemote(SyncEnvelope remote) async => applied.add(remote);

  @override
  Future<void> flagManual(SyncEnvelope remote) async => flagged.add(remote);

  @override
  Future<String?> lastSyncedAt() async => _lastSyncedAt;

  @override
  Future<void> setLastSyncedAt(String value) async => _lastSyncedAt = value;
}

class FakeTransport implements SyncTransport {
  FakeTransport({this.pullChanges = const [], this.reject = const [], this.failPush = false});

  final List<SyncEnvelope> pullChanges;
  final List<String> reject;
  final bool failPush;
  int pushCalls = 0;
  int pullCalls = 0;
  List<SyncEnvelope> lastPushed = const [];
  String? lastSince;

  @override
  Future<SyncPushResult> push({
    required String orgId,
    required List<SyncEnvelope> changes,
  }) async {
    pushCalls++;
    lastPushed = changes;
    if (failPush) throw const SyncTransportException('offline');
    final ids = changes.map((c) => c.id).toList();
    return SyncPushResult(
      accepted: ids.where((id) => !reject.contains(id)).toList(),
      rejected: ids.where(reject.contains).toList(),
      serverTime: '2026-11-22T06:00:00Z',
    );
  }

  @override
  Future<SyncPullResult> pull({required String orgId, required String? since}) async {
    pullCalls++;
    lastSince = since;
    return SyncPullResult(changes: pullChanges, serverTime: '2026-11-22T07:00:00Z');
  }
}

void main() {
  group('SyncEngine', () {
    test('air-gap: sync off makes zero transport calls', () async {
      final transport = FakeTransport();
      final engine = SyncEngine(
        transport: transport,
        queue: FakeQueue(pending: [row('a')]),
        config: const SyncConfig(isSyncEnabled: false),
      );

      final result = await engine.run();

      expect(result.skipped, isTrue);
      expect(result.reason, contains('air-gap'));
      expect(transport.pushCalls, 0);
      expect(transport.pullCalls, 0);
    });

    test('no bound org: skipped, still no calls', () async {
      final transport = FakeTransport();
      final engine = SyncEngine(
        transport: transport,
        queue: FakeQueue(pending: [row('a')], org: null),
        config: const SyncConfig(isSyncEnabled: true),
      );

      final result = await engine.run();

      expect(result.skipped, isTrue);
      expect(transport.pushCalls, 0);
    });

    test('pending rows are pushed and marked synced', () async {
      final queue = FakeQueue(pending: [row('a'), row('b')]);
      final engine = SyncEngine(
        transport: FakeTransport(),
        queue: queue,
        config: const SyncConfig(isSyncEnabled: true),
      );

      final result = await engine.run();

      expect(result.pushed, 2);
      expect(queue.synced, ['a', 'b']);
      expect(result.ok, isTrue);
    });

    test('a rejected row becomes a conflict, not a silent loss', () async {
      final queue = FakeQueue(pending: [row('a'), row('b')]);
      final engine = SyncEngine(
        transport: FakeTransport(reject: ['b']),
        queue: queue,
        config: const SyncConfig(isSyncEnabled: true),
      );

      final result = await engine.run();

      expect(result.pushed, 1);
      expect(result.rejected, 1);
      expect(queue.conflicted, ['b']);
      expect(result.ok, isFalse);
    });

    test('batching stops when a batch makes no progress', () async {
      final queue = FakeQueue(pending: List.generate(120, (i) => row('r$i')));
      final transport = FakeTransport(reject: List.generate(120, (i) => 'r$i'));
      final engine = SyncEngine(
        transport: transport,
        queue: queue,
        config: const SyncConfig(isSyncEnabled: true),
        batchSize: 50,
      );

      final result = await engine.run();

      expect(transport.pushCalls, 1, reason: 'nothing was accepted, so it must not spin');
      expect(result.rejected, 50);
    });

    test('a transport failure keeps the rest pending for the next run', () async {
      final queue = FakeQueue(pending: [row('a')]);
      final engine = SyncEngine(
        transport: FakeTransport(failPush: true),
        queue: queue,
        config: const SyncConfig(isSyncEnabled: true),
      );

      final result = await engine.run();

      expect(result.error, contains('offline'));
      expect(queue.synced, isEmpty);
      expect(await queue.pending(limit: 10), hasLength(1));
    });

    test('a remote row the device has never seen is applied', () async {
      final queue = FakeQueue();
      final engine = SyncEngine(
        transport: FakeTransport(pullChanges: [row('remote-1')]),
        queue: queue,
        config: const SyncConfig(isSyncEnabled: true),
      );

      final result = await engine.run();

      expect(result.pulled, 1);
      expect(queue.applied.single.id, 'remote-1');
    });

    test('a newer local edit survives an older remote copy', () async {
      final queue = FakeQueue()
        ..localUpdatedAtById['x'] = '2026-11-22T09:00:00Z';
      final engine = SyncEngine(
        transport: FakeTransport(pullChanges: [row('x', updatedAt: '2026-11-22T05:00:00Z')]),
        queue: queue,
        config: const SyncConfig(isSyncEnabled: true),
      );

      await engine.run();

      expect(queue.applied, isEmpty);
      expect(queue.flagged, isEmpty);
    });

    test('a money collision is flagged for the astrologer, not overwritten', () async {
      final queue = FakeQueue()
        ..localUpdatedAtById['fee'] = '2026-11-20T05:00:00Z'
        ..moneyTables.add('consultations');
      const remote = SyncEnvelope(
        id: 'fee',
        table: 'consultations',
        orgId: 'org-1',
        createdAt: '2026-11-01T05:00:00Z',
        updatedAt: '2026-11-22T05:00:00Z',
        payload: {'fee_paise': 50000},
      );
      final engine = SyncEngine(
        transport: FakeTransport(pullChanges: [remote]),
        queue: queue,
        config: const SyncConfig(isSyncEnabled: true),
      );

      final result = await engine.run();

      expect(result.conflicts, 1);
      expect(queue.flagged.single.id, 'fee');
      expect(queue.applied, isEmpty);
    });

    test('a remote delete propagates', () async {
      final queue = FakeQueue()..localUpdatedAtById['d'] = '2026-11-22T09:00:00Z';
      final engine = SyncEngine(
        transport: FakeTransport(pullChanges: [row('d', updatedAt: '2026-11-22T01:00:00Z', deleted: true)]),
        queue: queue,
        config: const SyncConfig(isSyncEnabled: true),
      );

      await engine.run();

      expect(queue.applied.single.id, 'd');
    });

    test('the server clock becomes the next `since`, and is sent back', () async {
      final queue = FakeQueue();
      final first = FakeTransport();
      await SyncEngine(
        transport: first,
        queue: queue,
        config: const SyncConfig(isSyncEnabled: true),
      ).run();

      expect(await queue.lastSyncedAt(), '2026-11-22T07:00:00Z');

      final second = FakeTransport();
      await SyncEngine(
        transport: second,
        queue: queue,
        config: const SyncConfig(isSyncEnabled: true),
      ).run();
      expect(second.lastSince, '2026-11-22T07:00:00Z');
    });

    test('an unconfigured transport reports why, and pushes nothing', () async {
      final queue = FakeQueue(pending: [row('a')]);
      final engine = SyncEngine(
        transport: const UnconfiguredTransport(),
        queue: queue,
        config: const SyncConfig(isSyncEnabled: true),
      );

      final result = await engine.run();

      expect(result.error, contains('No sync endpoint'));
      expect(queue.synced, isEmpty);
    });
  });
}
