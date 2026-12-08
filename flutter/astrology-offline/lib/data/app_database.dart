// Local database for NASVEN Jyotish Offline.
//
// Everything lives on the device. There is no network layer in this app and
// there must never be one: the astrologer's client list is the most private
// data he owns.

import 'package:flutter/services.dart';
import 'package:path/path.dart' as p;
import 'package:path_provider/path_provider.dart';
import 'package:sqflite/sqflite.dart';

import 'sql_splitter.dart';
import 'sync_schema.dart';

/// The one and only astrologer who owns this phone.
class AstrologerProfile {
  const AstrologerProfile({
    required this.name,
    this.firmName,
    this.phone,
    this.email,
    this.address,
    this.logoPath,
    this.signaturePath,
    this.footerNote,
  });

  final String name;
  final String? firmName;
  final String? phone;
  final String? email;
  final String? address;
  final String? logoPath;
  final String? signaturePath;
  final String? footerNote;

  static AstrologerProfile fromRow(Map<String, Object?> row) =>
      AstrologerProfile(
        name: row['name'] as String,
        firmName: row['firm_name'] as String?,
        phone: row['phone'] as String?,
        email: row['email'] as String?,
        address: row['address'] as String?,
        logoPath: row['logo_path'] as String?,
        signaturePath: row['signature_path'] as String?,
        footerNote: row['footer_note'] as String?,
      );

  Map<String, Object?> toRow() => <String, Object?>{
    'id': 1,
    'name': name,
    'firm_name': firmName,
    'phone': phone,
    'email': email,
    'address': address,
    'logo_path': logoPath,
    'signature_path': signaturePath,
    'footer_note': footerNote,
    'updated_at': DateTime.now().toUtc().toIso8601String(),
  };
}

class AppDatabase {
  AppDatabase._();

  static final AppDatabase instance = AppDatabase._();

  /// Bump only with a migration written in `onUpgrade`. Never silently.
  /// v3 (2026-12-07): CRM layer removed — consultations/reminders dropped.
  static const int schemaVersion = 3;

  static const String _dbFileName = 'nasven_jyotish.db';

  Database? _db;
  Future<Database>? _opening;

  /// Cached *future*, not just the result: the chart screen opens d1/moon/d9
  /// concurrently, and `_db ??= await _open()` let all three run onCreate.
  Future<Database> get database {
    final Database? existing = _db;
    if (existing != null) return Future<Database>.value(existing);
    return _opening ??= _open().then((Database db) {
      _db = db;
      return db;
    });
  }

  Future<Database> _open() async {
    final dir = await getApplicationDocumentsDirectory();
    final path = p.join(dir.path, _dbFileName);

    return openDatabase(
      path,
      version: schemaVersion,
      onConfigure: (db) => db.execute('PRAGMA foreign_keys = ON'),
      onCreate: (db, version) async {
        final script = await rootBundle.loadString('lib/data/schema.sql');
        await _runScript(db, script);
        await ensureSyncSchema(db);
      },
      onUpgrade: (db, from, to) async {
        if (from < 2) {
          await ensureSyncSchema(db);
          await backfillSyncOutbox(db);
        }
        if (from < 3) {
          // CRM हटाया गया (CRM अब अलग ऐप में है): परामर्श व स्मरण tables
          // गिराई गईं, और sync outbox में उन tables की बची पंक्तियाँ भी
          // साफ़ की गईं ताकि हट चुके tables का कोई pending envelope न बचे।
          // Runs after the v2 backfill above, so a v1 -> v3 jump passes
          // through the same state a v2 install already had.
          await db.execute('DROP TABLE IF EXISTS reminders');
          await db.execute('DROP TABLE IF EXISTS consultations');
          await db.delete(
            'sync_outbox',
            where: 'table_name IN (?, ?)',
            whereArgs: const <String>['consultations', 'reminders'],
          );
          await db.delete(
            'sync_deferred_remote',
            where: 'table_name IN (?, ?)',
            whereArgs: const <String>['consultations', 'reminders'],
          );
        }
        if (from > to) {
          throw StateError('No migration path from $from to $to');
        }
      },
    );
  }

  /// Runs the schema script on a fresh database.
  static Future<void> _runScript(Database db, String script) async {
    for (final statement in splitSqlStatements(script)) {
      await db.execute(statement);
    }
  }

  Future<AstrologerProfile?> loadProfile() async {
    final db = await database;
    final rows = await db.query(
      'astrologer_profile',
      where: 'id = 1',
      limit: 1,
    );
    if (rows.isEmpty) return null;
    return AstrologerProfile.fromRow(rows.first);
  }

  Future<void> saveProfile(AstrologerProfile profile) async {
    final db = await database;
    await db.insert(
      'astrologer_profile',
      profile.toRow(),
      conflictAlgorithm: ConflictAlgorithm.replace,
    );
  }

  Future<void> close() async {
    final Database? opening = _db;
    _db = null;
    _opening = null;
    await opening?.close();
  }
}
