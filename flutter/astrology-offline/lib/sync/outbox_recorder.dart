// Records local writes into `sync_outbox` without coupling UI/repositories to
// network transport. Surfaces unexpected DB failures visibly instead of dropping rows silently.

import 'dart:convert';
import 'package:flutter/foundation.dart' show debugPrint, kDebugMode;
import 'package:sqflite/sqflite.dart';
import '../data/sync_schema.dart';

class OutboxRecorder {
  const OutboxRecorder._();

  static const String unboundOrgId = 'unassigned';

  static Future<String> resolveOrgId(DatabaseExecutor db) async {
    final rows = await db.query(
      'sync_meta',
      where: 'key = ?',
      whereArgs: const ['org_id'],
      limit: 1,
    );
    if (rows.isEmpty) return unboundOrgId;
    final val = (rows.first['value'] as String?)?.trim() ?? '';
    return val.isEmpty ? unboundOrgId : val;
  }

  static Future<String?> syncIdForLocalRow(
    DatabaseExecutor db,
    String table,
    int localRowId,
  ) async {
    try {
      final rows = await db.query(
        'sync_outbox',
        columns: const ['id'],
        where: 'table_name = ? AND local_row_id = ?',
        whereArgs: [table, localRowId],
        limit: 1,
      );
      if (rows.isEmpty) return null;
      return rows.first['id'] as String?;
    } on DatabaseException catch (e) {
      if (e.isNoSuchTableError()) return null;
      if (kDebugMode) {
        debugPrint('[NASVEN-SYNC] syncIdForLocalRow failed: $e');
      }
      rethrow;
    }
  }

  static Future<void> record(
    DatabaseExecutor db, {
    required String table,
    required int localRowId,
    required Map<String, Object?> payload,
    required String createdAt,
    required String updatedAt,
    bool isDeleted = false,
  }) async {
    try {
      await ensureSyncSchema(db);
      final orgId = await resolveOrgId(db);
      final existing = await db.query(
        'sync_outbox',
        columns: const ['id', 'created_at'],
        where: 'table_name = ? AND local_row_id = ?',
        whereArgs: [table, localRowId],
        limit: 1,
      );

      final uuid = existing.isNotEmpty
          ? existing.first['id'] as String
          : generateUuidV4();
      final originalCreatedAt = existing.isNotEmpty
          ? existing.first['created_at'] as String
          : (createdAt.isEmpty ? updatedAt : createdAt);

      await db.insert(
        'sync_outbox',
        <String, Object?>{
          'id': uuid,
          'table_name': table,
          'local_row_id': localRowId,
          'org_id': orgId,
          'created_at': originalCreatedAt,
          'updated_at': updatedAt,
          'sync_status': 'PENDING',
          'is_deleted': isDeleted ? 1 : 0,
          'payload_json': jsonEncode(payload),
        },
        conflictAlgorithm: ConflictAlgorithm.replace,
      );
    } on DatabaseException catch (e) {
      if (e.isNoSuchTableError()) return;
      if (kDebugMode) {
        debugPrint('[NASVEN-SYNC] Outbox record failed ($table#$localRowId): $e');
      }
      rethrow;
    }
  }
}
