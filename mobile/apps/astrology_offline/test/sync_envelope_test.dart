// The Rule 17 §4.1 envelope on the wire, and the conflict law in §4.3.

import 'package:flutter_test/flutter_test.dart';
import 'package:nasven_astrology_offline/sync/conflict_resolver.dart';
import 'package:nasven_astrology_offline/sync/sync_envelope.dart';

void main() {
  group('SyncEnvelope', () {
    final envelope = SyncEnvelope(
      id: '3f0c8d2e-1111-4222-8333-444455556666',
      table: 'clients',
      orgId: 'org-1',
      createdAt: '2026-11-01T05:00:00Z',
      updatedAt: '2026-11-22T05:00:00Z',
      payload: const {'name': 'Test Jataka'},
    );

    test('serialises with the exact wire names the rule specifies', () {
      final json = envelope.toJson();
      expect(json.keys, containsAll(<String>[
        'id', 'table', 'org_id', 'created_at', 'updated_at', 'sync_status', 'is_deleted', 'payload',
      ]));
      expect(json['sync_status'], 'PENDING');
      expect(json['is_deleted'], 0);
    });

    test('round trips', () {
      final restored = SyncEnvelope.fromJson(envelope.toJson());
      expect(restored.id, envelope.id);
      expect(restored.table, 'clients');
      expect(restored.orgId, 'org-1');
      expect(restored.updatedAt, envelope.updatedAt);
      expect(restored.payload['name'], 'Test Jataka');
      expect(restored.status, SyncStatus.pending);
      expect(restored.isDeleted, isFalse);
    });

    test('status mapping is explicit, and unknown values stay pending', () {
      expect(SyncStatus.parse('SYNCED'), SyncStatus.synced);
      expect(SyncStatus.parse('CONFLICT'), SyncStatus.conflict);
      expect(SyncStatus.parse('PENDING'), SyncStatus.pending);
      expect(SyncStatus.parse(null), SyncStatus.pending);
      expect(SyncStatus.parse('WHATEVER'), SyncStatus.pending);
      expect(SyncStatus.conflict.wire, 'CONFLICT');
    });

    test('copyWith changes status only', () {
      final synced = envelope.copyWith(status: SyncStatus.synced);
      expect(synced.status, SyncStatus.synced);
      expect(synced.id, envelope.id);
      expect(synced.updatedAt, envelope.updatedAt);
    });
  });

  group('ConflictResolver (Rule 17 §4.3)', () {
    const older = '2026-11-20T05:00:00Z';
    const newer = '2026-11-22T05:00:00Z';

    test('the newer write wins', () {
      expect(
        ConflictResolver.decide(localUpdatedAt: older, remoteUpdatedAt: newer),
        ConflictOutcome.applyRemote,
      );
      expect(
        ConflictResolver.decide(localUpdatedAt: newer, remoteUpdatedAt: older),
        ConflictOutcome.keepLocal,
      );
    });

    test('equal timestamps resolve to the server, so devices converge', () {
      expect(
        ConflictResolver.decide(localUpdatedAt: newer, remoteUpdatedAt: newer),
        ConflictOutcome.applyRemote,
      );
    });

    test('a delete propagates instead of being resurrected by an edit', () {
      expect(
        ConflictResolver.decide(localUpdatedAt: newer, remoteUpdatedAt: older, remoteIsDeleted: true),
        ConflictOutcome.applyRemote,
      );
      expect(
        ConflictResolver.decide(localUpdatedAt: older, remoteUpdatedAt: newer, localIsDeleted: true),
        ConflictOutcome.applyRemote,
      );
    });

    test('money-bearing rows are never overwritten silently', () {
      expect(
        ConflictResolver.decide(localUpdatedAt: older, remoteUpdatedAt: newer, moneyBearing: true),
        ConflictOutcome.needsManual,
      );
      // ...but a local win is still a local win: nothing is lost.
      expect(
        ConflictResolver.decide(localUpdatedAt: newer, remoteUpdatedAt: older, moneyBearing: true),
        ConflictOutcome.keepLocal,
      );
    });

    test('an unparseable timestamp is flagged, not guessed', () {
      expect(
        ConflictResolver.decide(localUpdatedAt: 'yesterday', remoteUpdatedAt: newer),
        ConflictOutcome.needsManual,
      );
      expect(
        ConflictResolver.decide(localUpdatedAt: newer, remoteUpdatedAt: ''),
        ConflictOutcome.needsManual,
      );
    });

    test('offsets are compared as instants, not as strings', () {
      // 10:00+05:30 is 04:30Z — earlier than 05:00Z even though the string is "later".
      expect(
        ConflictResolver.decide(
          localUpdatedAt: '2026-11-22T10:00:00+05:30',
          remoteUpdatedAt: '2026-11-22T05:00:00Z',
        ),
        ConflictOutcome.applyRemote,
      );
    });
  });
}
