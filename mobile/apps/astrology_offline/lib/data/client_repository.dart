// Repository layer for client records in NASVEN Jyotish Offline.
//
// Encapsulates all SQLite queries against the 'clients' table.

import 'package:sqflite/sqflite.dart';
import 'app_database.dart';
import 'client.dart';

class ClientRepository {
  ClientRepository([Database? db]) : _customDb = db;

  final Database? _customDb;

  Future<Database> get _db async => _customDb ?? await AppDatabase.instance.database;

  Future<List<Client>> getClients({
    String search = '',
    bool showArchived = false,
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

    final rows = await db.query(
      'clients',
      where: whereClauses.join(' AND '),
      whereArgs: whereArgs,
      orderBy: 'updated_at DESC, name ASC',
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
    final clientWithTimestamps = client.copyWith(
      createdAt: client.createdAt.isEmpty ? now : client.createdAt,
      updatedAt: now,
    );
    return db.insert(
      'clients',
      clientWithTimestamps.toRow(includeId: false),
    );
  }

  Future<int> updateClient(Client client) async {
    if (client.id == null) {
      throw ArgumentError('Cannot update client without an id');
    }
    final db = await _db;
    final now = DateTime.now().toUtc().toIso8601String();
    final updated = client.copyWith(updatedAt: now);
    return db.update(
      'clients',
      updated.toRow(includeId: false),
      where: 'id = ?',
      whereArgs: [client.id],
    );
  }

  Future<int> setArchived(int id, bool archived) async {
    final db = await _db;
    final now = DateTime.now().toUtc().toIso8601String();
    return db.update(
      'clients',
      {
        'is_archived': archived ? 1 : 0,
        'updated_at': now,
      },
      where: 'id = ?',
      whereArgs: [id],
    );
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
