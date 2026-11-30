// Applies pulled remote SyncEnvelopes to local SQLite tables & `sync_outbox`.
// Defers remote child rows (e.g. consultations) whose parent client has not yet arrived,
// retrying them automatically when parent clients are applied so nothing is silently lost.

import 'dart:convert';
import 'package:sqflite/sqflite.dart';

import 'remote_row_mapper.dart';
import 'sync_envelope.dart';

Future<int?> resolveLocalClientId(DatabaseExecutor db, Map<String, Object?> payload) async {
  final syncId = payload['client_sync_id'] as String?;
  if (syncId != null && syncId.isNotEmpty) {
    final rows = await db.query(
      'sync_outbox',
      columns: const ['local_row_id'],
      where: 'id = ? AND table_name = ?',
      whereArgs: [syncId, 'clients'],
      limit: 1,
    );
    if (rows.isNotEmpty && rows.first['local_row_id'] != null) {
      return rows.first['local_row_id'] as int;
    }
  }
  return (payload['client_id'] as num?)?.toInt();
}

Future<void> _deferRemote(DatabaseExecutor db, SyncEnvelope remote) async {
  await db.insert(
    'sync_deferred_remote',
    <String, Object?>{
      'id': remote.id,
      'table_name': remote.table,
      'org_id': remote.orgId,
      'created_at': remote.createdAt,
      'updated_at': remote.updatedAt,
      'is_deleted': remote.isDeleted ? 1 : 0,
      'payload_json': jsonEncode(remote.payload),
    },
    conflictAlgorithm: ConflictAlgorithm.replace,
  );
}

Future<void> _retryDeferred(Database db) async {
  final rows = await db.query(
    'sync_deferred_remote',
    orderBy: 'updated_at ASC',
    limit: 100,
  );
  for (final r in rows) {
    final payload = (jsonDecode(r['payload_json'] as String) as Map).cast<String, Object?>();
    final env = SyncEnvelope(
      id: r['id'] as String,
      table: r['table_name'] as String,
      orgId: r['org_id'] as String,
      createdAt: r['created_at'] as String,
      updatedAt: r['updated_at'] as String,
      isDeleted: (r['is_deleted'] as num?)?.toInt() == 1,
      payload: payload,
    );
    final clientId = await resolveLocalClientId(db, env.payload);
    if (clientId == null) continue;
    await db.transaction((txn) async {
      await _applySingleEnvelope(txn, env, preResolvedClientId: clientId);
      await txn.delete('sync_deferred_remote', where: 'id = ?', whereArgs: [env.id]);
    });
  }
}

Future<void> applyRemoteEnvelope(Database db, SyncEnvelope remote) async {
  final appliedClient = await _applySingleEnvelope(db, remote);
  if (appliedClient) {
    await _retryDeferred(db);
  }
}

Future<bool> _applySingleEnvelope(
  DatabaseExecutor db,
  SyncEnvelope remote, {
  int? preResolvedClientId,
}) async {
  final existing = await db.query(
    'sync_outbox',
    columns: const ['local_row_id'],
    where: 'id = ? AND table_name = ?',
    whereArgs: [remote.id, remote.table],
    limit: 1,
  );
  var localRowId = existing.isNotEmpty ? existing.first['local_row_id'] as int? : null;

  if (remote.table == 'clients') {
    final row = remoteToClientRow(remote);
    if (localRowId != null) {
      await db.update('clients', row, where: 'id = ?', whereArgs: [localRowId]);
    } else {
      localRowId = await db.insert('clients', row);
    }
  } else if (remote.table == 'consultations') {
    final clientId =
        preResolvedClientId ?? await resolveLocalClientId(db, remote.payload);
    if (clientId == null) {
      await _deferRemote(db, remote);
      return false;
    }
    final row = remoteToConsultationRow(remote, clientId);
    if (localRowId != null) {
      await db.update('consultations', row, where: 'id = ?', whereArgs: [localRowId]);
    } else {
      localRowId = await db.insert('consultations', row);
    }
  } else if (remote.table == 'reminders') {
    if (remote.isDeleted && localRowId != null) {
      await db.delete('reminders', where: 'id = ?', whereArgs: [localRowId]);
    } else if (!remote.isDeleted) {
      final hasClientSyncRef = (remote.payload['client_sync_id'] as String?)?.isNotEmpty ?? false;
      final clientId =
          preResolvedClientId ?? await resolveLocalClientId(db, remote.payload);
      if (hasClientSyncRef && clientId == null) {
        await _deferRemote(db, remote);
        return false;
      }
      final row = remoteToReminderRow(remote, clientId);
      if (localRowId != null) {
        await db.update('reminders', row, where: 'id = ?', whereArgs: [localRowId]);
      } else {
        localRowId = await db.insert('reminders', row);
      }
    }
  }

  await db.insert(
    'sync_outbox',
    <String, Object?>{
      'id': remote.id,
      'table_name': remote.table,
      'local_row_id': localRowId,
      'org_id': remote.orgId,
      'created_at': remote.createdAt,
      'updated_at': remote.updatedAt,
      'sync_status': 'SYNCED',
      'is_deleted': remote.isDeleted ? 1 : 0,
      'payload_json': jsonEncode(remote.payload),
    },
    conflictAlgorithm: ConflictAlgorithm.replace,
  );

  return remote.table == 'clients' && localRowId != null;
}
