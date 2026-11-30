// Applies pulled remote SyncEnvelopes to local SQLite tables & `sync_outbox`.
// Separated from SqliteSyncQueue to satisfy Rule 12 (< 250 lines).

import 'dart:convert';
import 'package:sqflite/sqflite.dart';

import 'remote_row_mapper.dart';
import 'sync_envelope.dart';

Future<int?> resolveLocalClientId(Database db, Map<String, Object?> payload) async {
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

Future<void> applyRemoteEnvelope(Database db, SyncEnvelope remote) async {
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
    final clientId = await resolveLocalClientId(db, remote.payload);
    if (clientId != null) {
      final row = remoteToConsultationRow(remote, clientId);
      if (localRowId != null) {
        await db.update('consultations', row, where: 'id = ?', whereArgs: [localRowId]);
      } else {
        localRowId = await db.insert('consultations', row);
      }
    }
  } else if (remote.table == 'reminders') {
    if (remote.isDeleted && localRowId != null) {
      await db.delete('reminders', where: 'id = ?', whereArgs: [localRowId]);
    } else if (!remote.isDeleted) {
      final clientId = await resolveLocalClientId(db, remote.payload);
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
}
