// Repository layer for client records in NASVEN Jyotish Offline.
//
// Encapsulates all SQLite queries against the 'clients' table.

import 'package:sqflite/sqflite.dart';
import '../sync/outbox_recorder.dart';
import 'app_database.dart';
import 'chart_invalidation.dart';
import 'chart_repository.dart';
import 'client.dart';

/// How the client list is ordered. Kept here so the SQL has one owner.
enum ClientSort {
  recent,
  name,
  dob,
}

class ClientRepository {
  ClientRepository([Database? db]) : _customDb = db;

  final Database? _customDb;

  Future<Database> get _db async => _customDb ?? await AppDatabase.instance.database;

  Future<List<Client>> getClients({
    String search = '',
    bool showArchived = false,
    ClientSort sort = ClientSort.recent,
  }) async {
    final db = await _db;
    final whereClauses = <String>[];
    final whereArgs = <Object?>[];

    whereClauses.add('is_archived = ?');
    whereArgs.add(showArchived ? 1 : 0);

    final cleanSearch = search.trim();
    if (cleanSearch.isNotEmpty) {
      whereClauses.add('(name LIKE ? OR place_name LIKE ? OR father_name LIKE ?)');
      final pattern = '%$cleanSearch%';
      whereArgs.addAll([pattern, pattern, pattern]);
    }

    final String orderBy = switch (sort) {
      ClientSort.name => 'name COLLATE NOCASE ASC',
      ClientSort.dob => 'dob DESC, name ASC',
      ClientSort.recent => 'updated_at DESC, name ASC',
    };

    final rows = await db.query(
      'clients',
      where: whereClauses.join(' AND '),
      whereArgs: whereArgs,
      orderBy: orderBy,
    );

    return rows.map(Client.fromRow).toList();
  }

  Future<Client?> getClient(int id) async {
    final db = await _db;
    final rows = await db.query(
      'clients',
      where: 'id = ?',
      whereArgs: [id],
      limit: 1,
    );
    if (rows.isEmpty) return null;
    return Client.fromRow(rows.first);
  }

  Future<int> insertClient(Client client) async {
    final db = await _db;
    final now = DateTime.now().toUtc().toIso8601String();
    final createdAt = client.createdAt.isEmpty ? now : client.createdAt;
    final clientWithTimestamps = client.copyWith(
      createdAt: createdAt,
      updatedAt: now,
    );
    final id = await db.insert(
      'clients',
      clientWithTimestamps.toRow(includeId: false),
    );
    await OutboxRecorder.record(
      db,
      table: 'clients',
      localRowId: id,
      payload: clientWithTimestamps.copyWith(id: id).toRow(includeId: false),
      createdAt: createdAt,
      updatedAt: now,
    );
    return id;
  }

  Future<int> updateClient(Client client) async {
    if (client.id == null) {
      throw ArgumentError('Cannot update client without an id');
    }
    final db = await _db;
    final now = DateTime.now().toUtc().toIso8601String();
    final updated = client.copyWith(updatedAt: now);

    // Read the old birth fields first: if they changed, every cached chart is
    // now describing a different person and must be recomputed.
    final oldRows = await db.query(
      'clients',
      where: 'id = ?',
      whereArgs: [client.id],
      limit: 1,
    );
    final count = await db.update(
      'clients',
      updated.toRow(includeId: false),
      where: 'id = ?',
      whereArgs: [client.id],
    );
    if (count > 0) {
      await OutboxRecorder.record(
        db,
        table: 'clients',
        localRowId: client.id!,
        payload: updated.toRow(includeId: false),
        createdAt: updated.createdAt,
        updatedAt: now,
      );
      if (oldRows.isNotEmpty &&
          ChartInvalidation.birthFieldsChanged(
            oldRows.first,
            updated.toRow(includeId: false),
          )) {
        await ChartRepository(db).markStaleForClient(client.id!);
      }
    }
    return count;
  }

  Future<int> setArchived(int id, bool archived) async {
    final db = await _db;
    final now = DateTime.now().toUtc().toIso8601String();
    final count = await db.update(
      'clients',
      {
        'is_archived': archived ? 1 : 0,
        'updated_at': now,
      },
      where: 'id = ?',
      whereArgs: [id],
    );
    if (count > 0) {
      final rows = await db.query('clients', where: 'id = ?', whereArgs: [id], limit: 1);
      final payload = rows.isNotEmpty
          ? Client.fromRow(rows.first).toRow(includeId: false)
          : <String, Object?>{'is_archived': archived ? 1 : 0, 'updated_at': now};
      // Reversible archiving travels in payload.is_archived (not a permanent tombstone).
      await OutboxRecorder.record(
        db,
        table: 'clients',
        localRowId: id,
        payload: payload,
        createdAt: (rows.isNotEmpty ? rows.first['created_at'] as String? : null) ?? now,
        updatedAt: now,
      );
    }
    return count;
  }

  Future<int> countClients({bool includeArchived = false}) async {
    final db = await _db;
    final result = await db.rawQuery(
      includeArchived
          ? 'SELECT COUNT(*) as count FROM clients'
          : 'SELECT COUNT(*) as count FROM clients WHERE is_archived = 0',
    );
    return Sqflite.firstIntValue(result) ?? 0;
  }
}
