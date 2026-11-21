// Local database for NASVEN Jyotish Offline.
//
// Everything lives on the device. There is no network layer in this app and
// there must never be one: the astrologer's client list is the most private
// data he owns.

import 'package:flutter/services.dart';
import 'package:path/path.dart' as p;
import 'package:path_provider/path_provider.dart';
import 'package:sqflite/sqflite.dart';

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

/// Splits a SQL script into statements.
///
/// Comment lines are removed **before** splitting. Splitting first and then
/// discarding chunks that start with `--` drops any statement preceded by a
/// comment — which silently cost two tables in review before this was a
/// separate, tested function.
///
/// The schema contains no triggers or functions, so splitting on `;` is safe.
/// If that ever changes, this must move to a real statement splitter.
List<String> splitSqlStatements(String script) {
  final withoutComments = script
      .split('\n')
      .where((line) => !line.trimLeft().startsWith('--'))
      .join('\n');
  return withoutComments
      .split(';')
      .map((s) => s.trim())
      .where((s) => s.isNotEmpty)
      .toList();
}

class AppDatabase {
  AppDatabase._();

  static final AppDatabase instance = AppDatabase._();

  /// Bump only with a migration written in `onUpgrade`. Never silently.
  static const int schemaVersion = 1;

  static const String _dbFileName = 'nasven_jyotish.db';

  Database? _db;

  Future<Database> get database async => _db ??= await _open();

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
      },
      onUpgrade: (db, from, to) async {
        // v1 is the first version. Every future migration is additive and gets
        // its own numbered block here; applied versions are never edited.
        throw StateError('No migration path from $from to $to');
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
    await _db?.close();
    _db = null;
  }
}
