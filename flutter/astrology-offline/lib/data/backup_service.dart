// Local JSON Backup and Rule 17 Sovereign Sync Configuration.
// NASVEN Jyotish Offline. Rule 12 & Rule 17 compliant.

import 'dart:convert';
import 'dart:io';
import 'package:path/path.dart' as p;
import 'package:path_provider/path_provider.dart';
import 'package:sqflite/sqflite.dart';

import 'app_database.dart';

class SyncConfig {
  const SyncConfig({
    this.isSyncEnabled = false,
    this.serverUrl = 'https://api.nasven.com',
    this.lastSyncedAt,
  });

  final bool isSyncEnabled;
  final String serverUrl;
  final String? lastSyncedAt;

  Map<String, dynamic> toJson() => {
    'is_sync_enabled': isSyncEnabled,
    'server_url': serverUrl,
    'last_synced_at': lastSyncedAt,
  };

  static SyncConfig fromJson(Map<String, dynamic> json) => SyncConfig(
    // Default to off: the app must stay air-gapped unless the user opts in
    // after the sync feature actually ships.
    isSyncEnabled: json['is_sync_enabled'] as bool? ?? false,
    serverUrl: json['server_url'] as String? ?? 'https://api.nasven.com',
    lastSyncedAt: json['last_synced_at'] as String?,
  );
}

class ImportResult {
  const ImportResult({
    required this.clientsRestored,
    required this.consultationsRestored,
    required this.remindersRestored,
  });

  final int clientsRestored;
  final int consultationsRestored;
  final int remindersRestored;
}

class BackupService {
  BackupService([Database? db]) : _customDb = db;

  final Database? _customDb;

  Future<Database> get _db async => _customDb ?? await AppDatabase.instance.database;

  Future<SyncConfig> loadSyncConfig() async {
    try {
      final dir = await getApplicationDocumentsDirectory();
      final file = File(p.join(dir.path, 'sync_config.json'));
      if (!await file.exists()) return const SyncConfig();
      final content = await file.readAsString();
      return SyncConfig.fromJson(jsonDecode(content) as Map<String, dynamic>);
    } catch (_) {
      return const SyncConfig();
    }
  }

  Future<void> saveSyncConfig(SyncConfig config) async {
    try {
      final dir = await getApplicationDocumentsDirectory();
      final file = File(p.join(dir.path, 'sync_config.json'));
      await file.writeAsString(jsonEncode(config.toJson()));
    } catch (_) {}
  }

  Future<Map<String, dynamic>> exportToJsonMap() async {
    final db = await _db;
    // Read the profile through the same database handle, so a test or a
    // custom database never silently exports the live profile.
    final profileRows = await db.query(
      'astrologer_profile',
      where: 'id = 1',
      limit: 1,
    );
    final clientRows = await db.query('clients');
    final consultRows = await db.query('consultations');
    final reminderRows = await db.query('reminders');

    return {
      'app': 'nasven_jyotish',
      'version': '1.0.0',
      'exported_at': DateTime.now().toUtc().toIso8601String(),
      'profile': profileRows.isEmpty ? null : profileRows.first,
      'clients': clientRows,
      'consultations': consultRows,
      'reminders': reminderRows,
    };
  }

  /// A restore must be idempotent: importing the same backup twice should not
  /// double the consultation ledger or the reminder list.
  static Future<bool> _consultationExists(
    DatabaseExecutor db,
    Map<String, Object?> row,
  ) async {
    final rows = await db.query(
      'consultations',
      columns: const <String>['id'],
      where: 'client_id = ? AND held_on = ? AND mode = ? '
          "AND COALESCE(subject, '') = ? AND COALESCE(notes, '') = ? "
          "AND fee_paise = ? AND COALESCE(follow_up_on, '') = ? AND status = ?",
      whereArgs: <Object?>[
        row['client_id'],
        row['held_on'],
        row['mode'],
        row['subject'] ?? '',
        row['notes'] ?? '',
        row['fee_paise'],
        row['follow_up_on'] ?? '',
        row['status'],
      ],
      limit: 1,
    );
    return rows.isNotEmpty;
  }

  static Future<bool> _reminderExists(
    DatabaseExecutor db,
    Map<String, Object?> row,
  ) async {
    final rows = await db.query(
      'reminders',
      columns: const <String>['id'],
      where: "client_id IS ? AND due_on = ? AND kind = ? AND COALESCE(note, '') = ?",
      whereArgs: <Object?>[
        row['client_id'],
        row['due_on'],
        row['kind'],
        row['note'] ?? '',
      ],
      limit: 1,
    );
    return rows.isNotEmpty;
  }

  Future<ImportResult> importFromJsonMap(Map<String, dynamic> data) async {
    if (data['app'] != 'nasven_jyotish') {
      throw const FormatException('अमान्य बैकअप फ़ाइल प्रारूप (Invalid NASVEN backup)');
    }

    final db = await _db;
    int cCount = 0;
    int conCount = 0;
    int rCount = 0;

    await db.transaction((txn) async {
      if (data['profile'] != null) {
        final profRow = Map<String, Object?>.from(data['profile'] as Map);
        await txn.insert('astrologer_profile', profRow, conflictAlgorithm: ConflictAlgorithm.replace);
      }

      final oldToNewClientIds = <int, int>{};
      final clientList = (data['clients'] as List?) ?? [];
      for (final raw in clientList) {
        final row = Map<String, Object?>.from(raw as Map);
        final oldId = row['id'] as int?;
        final cleanRow = Map<String, Object?>.from(row)..remove('id');

        final existing = await txn.query(
          'clients',
          where: 'name = ? AND dob = ? AND tob = ?',
          whereArgs: [row['name'], row['dob'], row['tob']],
          limit: 1,
        );

        int newId;
        if (existing.isNotEmpty) {
          newId = existing.first['id'] as int;
          await txn.update('clients', cleanRow, where: 'id = ?', whereArgs: [newId]);
        } else {
          newId = await txn.insert('clients', cleanRow);
        }
        if (oldId != null) oldToNewClientIds[oldId] = newId;
        cCount++;
      }

      final consultList = (data['consultations'] as List?) ?? [];
      for (final raw in consultList) {
        final row = Map<String, Object?>.from(raw as Map);
        final oldClientId = row['client_id'] as int?;
        final targetClientId = oldToNewClientIds[oldClientId] ?? oldClientId;
        if (targetClientId == null) continue;

        final cleanRow = Map<String, Object?>.from(row)
          ..remove('id')
          ..['client_id'] = targetClientId;
        if (await _consultationExists(txn, cleanRow)) continue;
        await txn.insert('consultations', cleanRow);
        conCount++;
      }

      final reminderList = (data['reminders'] as List?) ?? [];
      for (final raw in reminderList) {
        final row = Map<String, Object?>.from(raw as Map);
        final oldClientId = row['client_id'] as int?;
        final targetClientId = oldClientId != null ? (oldToNewClientIds[oldClientId] ?? oldClientId) : null;

        final cleanRow = Map<String, Object?>.from(row)
          ..remove('id')
          ..['client_id'] = targetClientId;
        if (await _reminderExists(txn, cleanRow)) continue;
        await txn.insert('reminders', cleanRow);
        rCount++;
      }
    });

    return ImportResult(
      clientsRestored: cCount,
      consultationsRestored: conCount,
      remindersRestored: rCount,
    );
  }

  Future<Map<String, int>> getRecordCounts() async {
    final db = await _db;
    final cRes = await db.rawQuery('SELECT COUNT(*) as count FROM clients WHERE is_archived = 0');
    final conRes = await db.rawQuery('SELECT COUNT(*) as count FROM consultations');
    final rRes = await db.rawQuery('SELECT COUNT(*) as count FROM reminders WHERE is_done = 0');

    return {
      'clients': (cRes.first['count'] as num?)?.toInt() ?? 0,
      'consultations': (conRes.first['count'] as num?)?.toInt() ?? 0,
      'reminders': (rRes.first['count'] as num?)?.toInt() ?? 0,
    };
  }
}
