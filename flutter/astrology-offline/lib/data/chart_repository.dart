// Chart cache on the device, and the staleness law that guards it.
//
// Until now the `charts` table existed in `schema.sql` but nothing wrote to it,
// so `is_stale` was decoration. This repository makes the table real: every
// chart is stored with the engine build that produced it, and a row from another
// build is marked stale and recomputed instead of being shown as current.

import 'package:sqflite/sqflite.dart';

import '../engine/chart_calculator.dart';
import '../engine/chart_freshness.dart';
import 'app_database.dart';
import 'chart_codec.dart';

class ChartRepository {
  ChartRepository([Database? db]) : _customDb = db;

  final Database? _customDb;

  Future<Database> get _db async => _customDb ?? await AppDatabase.instance.database;

  /// Marks every row produced by another engine build. Call once at startup.
  Future<int> markStaleForEngineChange() async {
    final db = await _db;
    return db.update(
      'charts',
      <String, Object?>{'is_stale': 1},
      where: 'engine_version <> ?',
      whereArgs: <Object?>[ChartFreshness.currentEngineVersion],
    );
  }

  /// Marks every chart belonging to [clientId] stale.
  ///
  /// Called when the astrologer corrects a birth field. Without this the
  /// repository would happily serve a payload computed from the old data,
  /// because the engine version did not change.
  Future<int> markStaleForClient(int clientId) async {
    final db = await _db;
    return db.update(
      'charts',
      <String, Object?>{'is_stale': 1},
      where: 'client_id = ?',
      whereArgs: <Object?>[clientId],
    );
  }

  /// Returns the stored payload only when it is safe to show again.
  ///
  /// A stale row, a row from another build, or an unreadable one is skipped
  /// and `null` is returned, which forces the caller to recompute.
  Future<ChartPayload?> loadFresh({
    required int clientId,
    required String chartType,
  }) async {
    final db = await _db;
    final rows = await db.query(
      'charts',
      where: 'client_id = ? AND chart_type = ? AND is_stale = 0',
      whereArgs: <Object?>[clientId, chartType],
      orderBy: 'computed_at DESC',
      limit: 1,
    );
    if (rows.isEmpty) return null;

    final row = rows.first;
    final rowId = row['id'];
    final storedVersion = (row['engine_version'] as String?) ?? '';

    if (ChartFreshness.decide(storedVersion) == ChartDecision.recompute) {
      await _markStale(rowId);
      return null;
    }

    try {
      return ChartCodec.decode(row['payload_json'] as String);
    } catch (_) {
      // A payload we cannot read is worse than no payload: never show it.
      await _markStale(rowId);
      return null;
    }
  }

  Future<void> save({required int clientId, required ChartPayload chart}) async {
    final db = await _db;
    await db.insert(
      'charts',
      <String, Object?>{
        'client_id': clientId,
        'chart_type': chart.chartType,
        'engine_version': chart.engineVersion,
        'payload_json': ChartCodec.encode(chart),
        'computed_at': chart.computedAt,
        'is_stale': 0,
      },
      conflictAlgorithm: ConflictAlgorithm.replace,
    );
  }

  /// Reuse the stored chart when it is fresh, otherwise compute and store.
  Future<ChartPayload> resolve({
    required int clientId,
    required String chartType,
    required ChartPayload Function() compute,
  }) async {
    final cached = await loadFresh(clientId: clientId, chartType: chartType);
    if (cached != null) return cached;

    final fresh = compute();
    await save(clientId: clientId, chart: fresh);
    return fresh;
  }

  Future<void> _markStale(Object? rowId) async {
    if (rowId == null) return;
    final db = await _db;
    await db.update(
      'charts',
      <String, Object?>{'is_stale': 1},
      where: 'id = ?',
      whereArgs: <Object?>[rowId],
    );
  }
}
