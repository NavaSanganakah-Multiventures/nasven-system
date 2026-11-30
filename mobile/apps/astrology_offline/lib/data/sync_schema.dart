// Additive SQLite v2 sync schema, UUID v4 helper, and v1->v2 outbox backfill (Rule 17 §4.1).
// Kept separate from v1 `schema.sql` so v1 migrations and `schema_test.dart` stay untouched.

import 'dart:convert';
import 'dart:math';
import 'package:sqflite/sqflite.dart';

final Random _rng = Random.secure();

String generateUuidV4() {
  final bytes = List<int>.generate(16, (_) => _rng.nextInt(256));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  String hex(int n) => n.toRadixString(16).padLeft(2, '0');
  final h = bytes.map(hex).join();
  return '${h.substring(0, 8)}-${h.substring(8, 12)}-'
      '${h.substring(12, 16)}-${h.substring(16, 20)}-${h.substring(20, 32)}';
}

Future<void> ensureSyncSchema(DatabaseExecutor db) async {
  await db.execute('''
    CREATE TABLE IF NOT EXISTS sync_meta (
      key   TEXT PRIMARY KEY,
      value TEXT NOT NULL
    )
  ''');

  await db.execute('''
    CREATE TABLE IF NOT EXISTS sync_outbox (
      id           TEXT PRIMARY KEY,
      table_name   TEXT NOT NULL,
      local_row_id INTEGER,
      org_id       TEXT NOT NULL,
      created_at   TEXT NOT NULL,
      updated_at   TEXT NOT NULL,
      sync_status  TEXT NOT NULL DEFAULT 'PENDING'
                   CHECK (sync_status IN ('PENDING', 'SYNCED', 'CONFLICT')),
      is_deleted   INTEGER NOT NULL DEFAULT 0 CHECK (is_deleted IN (0, 1)),
      payload_json TEXT NOT NULL,
      UNIQUE (table_name, local_row_id)
    )
  ''');

  await db.execute('''
    CREATE TABLE IF NOT EXISTS sync_deferred_remote (
      id           TEXT PRIMARY KEY,
      table_name   TEXT NOT NULL,
      org_id       TEXT NOT NULL,
      created_at   TEXT NOT NULL,
      updated_at   TEXT NOT NULL,
      is_deleted   INTEGER NOT NULL DEFAULT 0 CHECK (is_deleted IN (0, 1)),
      payload_json TEXT NOT NULL
    )
  ''');

  await db.execute('''
    CREATE INDEX IF NOT EXISTS idx_sync_outbox_status
      ON sync_outbox (sync_status, updated_at ASC)
  ''');
}

/// Seeds pre-upgrade v1 rows into `sync_outbox` cleanly without tombstoning
/// reversible archives. Idempotent via UNIQUE(table_name, local_row_id).
Future<void> backfillSyncOutbox(DatabaseExecutor db) async {
  await ensureSyncSchema(db);
  final metaRows = await db.query(
    'sync_meta',
    where: 'key = ?',
    whereArgs: const ['org_id'],
    limit: 1,
  );
  final rawOrg = metaRows.isEmpty ? null : metaRows.first['value'] as String?;
  final orgId = (rawOrg != null && rawOrg.trim().isNotEmpty) ? rawOrg.trim() : 'unassigned';
  final now = DateTime.now().toUtc().toIso8601String();

  final clientSyncIds = <int, String>{};
  final existingMapRows = await db.query(
    'sync_outbox',
    columns: const ['id', 'local_row_id'],
    where: 'table_name = ? AND local_row_id IS NOT NULL',
    whereArgs: const ['clients'],
  );
  for (final r in existingMapRows) {
    final lid = (r['local_row_id'] as num?)?.toInt();
    final uuid = r['id'] as String?;
    if (lid != null && uuid != null) clientSyncIds[lid] = uuid;
  }

  final clients = await db.rawQuery('''
    SELECT c.* FROM clients c
    WHERE NOT EXISTS (
      SELECT 1 FROM sync_outbox o WHERE o.table_name = 'clients' AND o.local_row_id = c.id
    )
  ''');
  for (final c in clients) {
    final id = (c['id'] as num).toInt();
    final uuid = generateUuidV4();
    clientSyncIds[id] = uuid;
    final payload = Map<String, Object?>.from(c)..remove('id');
    final createdAt = (c['created_at'] as String?) ?? now;
    final updatedAt = (c['updated_at'] as String?) ?? createdAt;
    await db.insert('sync_outbox', <String, Object?>{
      'id': uuid,
      'table_name': 'clients',
      'local_row_id': id,
      'org_id': orgId,
      'created_at': createdAt,
      'updated_at': updatedAt,
      'sync_status': 'PENDING',
      'is_deleted': 0,
      'payload_json': jsonEncode(payload),
    }, conflictAlgorithm: ConflictAlgorithm.ignore);
  }

  for (final table in const ['consultations', 'reminders']) {
    final rows = await db.rawQuery('''
      SELECT t.* FROM $table t
      WHERE NOT EXISTS (
        SELECT 1 FROM sync_outbox o WHERE o.table_name = '$table' AND o.local_row_id = t.id
      )
    ''');
    for (final row in rows) {
      final id = (row['id'] as num).toInt();
      final clientId = (row['client_id'] as num?)?.toInt();
      final clientSyncId = clientId != null ? clientSyncIds[clientId] : null;
      final payload = <String, Object?>{
        ...Map<String, Object?>.from(row)..remove('id'),
        if (clientSyncId != null) 'client_sync_id': clientSyncId,
      };
      final createdAt = (row['created_at'] as String?) ?? now;
      await db.insert('sync_outbox', <String, Object?>{
        'id': generateUuidV4(),
        'table_name': table,
        'local_row_id': id,
        'org_id': orgId,
        'created_at': createdAt,
        'updated_at': createdAt,
        'sync_status': 'PENDING',
        'is_deleted': 0,
        'payload_json': jsonEncode(payload),
      }, conflictAlgorithm: ConflictAlgorithm.ignore);
    }
  }
}
