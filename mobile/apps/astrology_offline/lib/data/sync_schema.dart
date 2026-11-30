// Additive SQLite v2 sync schema & UUID v4 helper (Rule 17 §4.1).
// Kept separate from v1 `schema.sql` so v1 migrations and `schema_test.dart`
// guarantees stay untouched.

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
    CREATE INDEX IF NOT EXISTS idx_sync_outbox_status
      ON sync_outbox (sync_status, updated_at ASC)
  ''');
}
