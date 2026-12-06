// SQLite implementation of Rule 17 [SyncQueue], backed by `sync_outbox` and `sync_meta`.

import 'dart:convert';
import 'package:sqflite/sqflite.dart';

import '../data/app_database.dart';
import '../data/sync_schema.dart';
import 'outbox_recorder.dart';
import 'remote_applier.dart';
import 'sync_engine.dart';
import 'sync_envelope.dart';

class SyncQueueSummary {
  const SyncQueueSummary({
    this.orgId,
    this.deviceId,
    this.hasToken = false,
    this.lastSyncedAt,
    this.pendingCount = 0,
    this.conflictCount = 0,
  });

  final String? orgId;
  final String? deviceId;
  final bool hasToken;
  final String? lastSyncedAt;
  final int pendingCount;
  final int conflictCount;
}

class SqliteSyncQueue implements SyncQueue {
  SqliteSyncQueue([Database? db]) : _customDb = db;

  final Database? _customDb;

  Future<Database> get _db async {
    final db = _customDb ?? await AppDatabase.instance.database;
    await ensureSyncSchema(db);
    return db;
  }

  Future<String?> _getMeta(DatabaseExecutor db, String key) async {
    final rows = await db.query('sync_meta', where: 'key = ?', whereArgs: [key], limit: 1);
    return rows.isEmpty ? null : rows.first['value'] as String?;
  }

  Future<void> _setMeta(DatabaseExecutor db, String key, String value) async {
    await db.insert(
      'sync_meta',
      {'key': key, 'value': value},
      conflictAlgorithm: ConflictAlgorithm.replace,
    );
  }

  Future<String> ensureDeviceId() async {
    final db = await _db;
    final existing = await _getMeta(db, 'device_id');
    if (existing != null && existing.isNotEmpty) return existing;
    final id = generateUuidV4();
    await _setMeta(db, 'device_id', id);
    return id;
  }

  Future<void> bindSession({
    required String orgId,
    String? accessToken,
    String? deviceId,
  }) async {
    final db = await _db;
    final cleanOrg = orgId.trim();
    if (cleanOrg.isEmpty) return;
    await _setMeta(db, 'org_id', cleanOrg);
    if (accessToken != null && accessToken.trim().isNotEmpty) {
      await _setMeta(db, 'access_token', accessToken.trim());
    }
    if (deviceId != null && deviceId.trim().isNotEmpty) {
      await _setMeta(db, 'device_id', deviceId.trim());
    } else {
      await ensureDeviceId();
    }
    await db.update(
      'sync_outbox',
      {'org_id': cleanOrg},
      where: 'org_id = ?',
      whereArgs: const [OutboxRecorder.unboundOrgId],
    );
  }

  Future<String?> getAccessToken() async => _getMeta(await _db, 'access_token');

  Future<void> clearSession() async {
    final db = await _db;
    await db.delete('sync_meta', where: "key IN ('access_token', 'org_id')");
  }

  Future<SyncQueueSummary> summary() async {
    final db = await _db;
    final pRows = await db.rawQuery(
      "SELECT COUNT(*) AS c FROM sync_outbox WHERE sync_status = 'PENDING'",
    );
    final cRows = await db.rawQuery(
      "SELECT COUNT(*) AS c FROM sync_outbox WHERE sync_status = 'CONFLICT'",
    );
    return SyncQueueSummary(
      orgId: await orgId(),
      deviceId: await _getMeta(db, 'device_id'),
      hasToken: ((await _getMeta(db, 'access_token')) ?? '').isNotEmpty,
      lastSyncedAt: await _getMeta(await _db, 'last_synced_at'),
      pendingCount: Sqflite.firstIntValue(pRows) ?? 0,
      conflictCount: Sqflite.firstIntValue(cRows) ?? 0,
    );
  }

  @override
  Future<String?> orgId() async => _getMeta(await _db, 'org_id');

  @override
  Future<String?> lastSyncedAt() async => _getMeta(await _db, 'last_synced_at');

  @override
  Future<void> setLastSyncedAt(String value) async => _setMeta(await _db, 'last_synced_at', value);

  @override
  Future<List<SyncEnvelope>> pending({required int limit}) async {
    final db = await _db;
    final org = await _getMeta(db, 'org_id');
    if (org == null || org.isEmpty) return const [];
    final rows = await db.query(
      'sync_outbox',
      where: 'org_id = ? AND sync_status = ?',
      whereArgs: [org, 'PENDING'],
      orderBy: 'updated_at ASC',
      limit: limit,
    );
    return rows.map((r) {
      final decoded = jsonDecode(r['payload_json'] as String) as Map;
      return SyncEnvelope(
        id: r['id'] as String,
        table: r['table_name'] as String,
        orgId: r['org_id'] as String,
        createdAt: r['created_at'] as String,
        updatedAt: r['updated_at'] as String,
        status: SyncStatus.parse(r['sync_status'] as String?),
        isDeleted: (r['is_deleted'] as num?)?.toInt() == 1,
        payload: decoded.cast<String, Object?>(),
      );
    }).toList();
  }

  Future<void> _setStatus(Iterable<String> ids, String status) async {
    final list = ids.toList();
    if (list.isEmpty) return;
    final db = await _db;
    final placeholders = List.filled(list.length, '?').join(',');
    await db.rawUpdate(
      'UPDATE sync_outbox SET sync_status = ? WHERE id IN ($placeholders)',
      [status, ...list],
    );
  }

  @override
  Future<void> markSynced(Iterable<String> ids) => _setStatus(ids, 'SYNCED');

  @override
  Future<void> markConflict(Iterable<String> ids) => _setStatus(ids, 'CONFLICT');

  @override
  Future<String?> localUpdatedAt(SyncEnvelope remote) async {
    final db = await _db;
    final rows = await db.query(
      'sync_outbox',
      columns: const ['updated_at'],
      where: 'id = ? AND table_name = ?',
      whereArgs: [remote.id, remote.table],
      limit: 1,
    );
    return rows.isEmpty ? null : rows.first['updated_at'] as String?;
  }

  @override
  Future<bool> localIsDeleted(SyncEnvelope remote) async {
    final db = await _db;
    final rows = await db.query(
      'sync_outbox',
      columns: const ['is_deleted'],
      where: 'id = ? AND table_name = ?',
      whereArgs: [remote.id, remote.table],
      limit: 1,
    );
    return rows.isNotEmpty && ((rows.first['is_deleted'] as num?)?.toInt() == 1);
  }

  @override
  Future<bool> isMoneyBearing(SyncEnvelope remote) async {
    // Phase D1: only Vedic consultation fees are money-bearing. The retired
    // `books_invoices` target is no longer a valid sync table.
    if (remote.table != 'consultations') return false;
    final remoteFee = (remote.payload['fee_paise'] as num?)?.toInt() ?? 0;
    if (remoteFee > 0) return true;
    final db = await _db;
    final rows = await db.query(
      'sync_outbox',
      columns: const ['payload_json'],
      where: 'id = ? AND table_name = ?',
      whereArgs: [remote.id, remote.table],
      limit: 1,
    );
    if (rows.isEmpty) return false;
    final localPayload = jsonDecode(rows.first['payload_json'] as String) as Map;
    return ((localPayload['fee_paise'] as num?)?.toInt() ?? 0) > 0;
  }

  @override
  Future<void> applyRemote(SyncEnvelope remote) async =>
      applyRemoteEnvelope(await _db, remote);

  @override
  Future<void> flagManual(SyncEnvelope remote) async => markConflict([remote.id]);
}
