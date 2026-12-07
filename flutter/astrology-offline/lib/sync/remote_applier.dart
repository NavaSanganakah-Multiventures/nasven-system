// Applies pulled remote SyncEnvelopes to local SQLite tables & `sync_outbox`.
//
// Only `clients` rows are applied locally: the CRM tables (consultations,
// reminders) that used to be applied here were removed with the CRM layer in
// schema v3, so there are no child rows left to defer waiting for a parent.

import 'dart:convert';
import 'package:sqflite/sqflite.dart';

import 'remote_row_mapper.dart';
import 'sync_envelope.dart';

Future<void> applyRemoteEnvelope(Database db, SyncEnvelope remote) async {
  await _applySingleEnvelope(db, remote);
}

Future<bool> _applySingleEnvelope(
  DatabaseExecutor db,
  SyncEnvelope remote,
) async {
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
