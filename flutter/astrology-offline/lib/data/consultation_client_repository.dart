// Repository layer for astrologer consultations and reminders in NASVEN Jyotish.

import 'package:sqflite/sqflite.dart';
import '../sync/outbox_recorder.dart';
import 'app_database.dart';
import 'consultation.dart';
import 'reminder.dart';

class ConsultationClientRepository {
  ConsultationClientRepository([Database? db]) : _customDb = db;

  final Database? _customDb;

  Future<Database> get _db async => _customDb ?? await AppDatabase.instance.database;

  Future<List<Consultation>> getConsultationsByClient(int clientId) async {
    final db = await _db;
    final rows = await db.query(
      'consultations',
      where: 'client_id = ?',
      whereArgs: [clientId],
      orderBy: 'held_on DESC, id DESC',
    );
    return rows.map(Consultation.fromRow).toList();
  }

  /// Consultations whose [Consultation.heldOn] falls between two `YYYY-MM-DD`
  /// keys (both inclusive), oldest first. The "आज" dashboard reads the current
  /// month-to-date slice through this instead of loading the whole ledger.
  Future<List<Consultation>> getConsultationsBetween(
    String fromInclusive,
    String toInclusive,
  ) async {
    final db = await _db;
    final rows = await db.query(
      'consultations',
      where: 'held_on BETWEEN ? AND ?',
      whereArgs: [fromInclusive, toInclusive],
      orderBy: 'held_on ASC, id ASC',
    );
    return rows.map(Consultation.fromRow).toList();
  }

  Future<List<Consultation>> getRecentConsultations({int limit = 50}) async {
    final db = await _db;
    final rows = await db.query(
      'consultations',
      orderBy: 'held_on DESC, id DESC',
      limit: limit,
    );
    return rows.map(Consultation.fromRow).toList();
  }

  Future<int> insertConsultation(Consultation consultation) async {
    final db = await _db;
    final now = DateTime.now().toUtc().toIso8601String();
    final c = consultation.copyWith(
      createdAt: consultation.createdAt.isEmpty ? now : consultation.createdAt,
    );
    final id = await db.insert('consultations', c.toRow(includeId: false));
    final clientSyncId = await OutboxRecorder.syncIdForLocalRow(db, 'clients', c.clientId);
    final payload = <String, Object?>{
      ...c.toRow(includeId: false),
      if (clientSyncId != null) 'client_sync_id': clientSyncId,
    };
    await OutboxRecorder.record(
      db,
      table: 'consultations',
      localRowId: id,
      payload: payload,
      createdAt: c.createdAt,
      updatedAt: now,
    );

    // Automatically create a followup reminder if follow_up_on is set
    if (c.followUpOn != null && c.followUpOn!.isNotEmpty) {
      await insertReminder(
        Reminder(
          clientId: c.clientId,
          dueOn: c.followUpOn!,
          kind: 'followup',
          note: 'परामर्श फ़ॉलो-अप: ${c.subject ?? "सामान्य"}',
          createdAt: now,
        ),
      );
    }

    return id;
  }

  Future<int> getTotalFeesPaise() async {
    final db = await _db;
    final result = await db.rawQuery('SELECT SUM(fee_paise) as total FROM consultations');
    if (result.isEmpty || result.first['total'] == null) return 0;
    return (result.first['total'] as num).toInt();
  }

  /// Total dakshina recorded for one client, in paise.
  Future<int> getFeesForClient(int clientId) async {
    final db = await _db;
    final result = await db.rawQuery(
      'SELECT SUM(fee_paise) AS total FROM consultations WHERE client_id = ?',
      [clientId],
    );
    return (result.first['total'] as num?)?.toInt() ?? 0;
  }

  /// Dakshina for one client in [month] (a `YYYY-MM` prefix), in paise.
  Future<int> getFeesForClientThisMonth(int clientId, DateTime month) async {
    final db = await _db;
    final String prefix = '${month.year.toString().padLeft(4, '0')}-'
        '${month.month.toString().padLeft(2, '0')}%';
    final result = await db.rawQuery(
      'SELECT SUM(fee_paise) AS total FROM consultations '
      'WHERE client_id = ? AND held_on LIKE ?',
      [clientId, prefix],
    );
    return (result.first['total'] as num?)?.toInt() ?? 0;
  }

  Future<List<Reminder>> getReminders({bool showDone = false}) async {
    final db = await _db;
    final rows = await db.query(
      'reminders',
      where: 'is_done = ?',
      whereArgs: [showDone ? 1 : 0],
      orderBy: 'due_on ASC, id ASC',
    );
    return rows.map(Reminder.fromRow).toList();
  }

  Future<int> insertReminder(Reminder reminder) async {
    final db = await _db;
    final now = DateTime.now().toUtc().toIso8601String();
    final r = reminder.copyWith(
      createdAt: reminder.createdAt.isEmpty ? now : reminder.createdAt,
    );
    final id = await db.insert('reminders', r.toRow(includeId: false));
    final clientSyncId = r.clientId != null
        ? await OutboxRecorder.syncIdForLocalRow(db, 'clients', r.clientId!)
        : null;
    await OutboxRecorder.record(
      db,
      table: 'reminders',
      localRowId: id,
      payload: <String, Object?>{
        ...r.toRow(includeId: false),
        if (clientSyncId != null) 'client_sync_id': clientSyncId,
      },
      createdAt: r.createdAt,
      updatedAt: now,
    );
    return id;
  }

  Future<int> setReminderDone(int id, bool done) async {
    final db = await _db;
    final count = await db.update(
      'reminders',
      {'is_done': done ? 1 : 0},
      where: 'id = ?',
      whereArgs: [id],
    );
    if (count > 0) {
      final rows = await db.query('reminders', where: 'id = ?', whereArgs: [id], limit: 1);
      if (rows.isNotEmpty) {
        final r = Reminder.fromRow(rows.first);
        final clientSyncId = r.clientId != null
            ? await OutboxRecorder.syncIdForLocalRow(db, 'clients', r.clientId!)
            : null;
        await OutboxRecorder.record(
          db,
          table: 'reminders',
          localRowId: id,
          payload: <String, Object?>{
            ...r.toRow(includeId: false),
            if (clientSyncId != null) 'client_sync_id': clientSyncId,
          },
          createdAt: r.createdAt,
          updatedAt: DateTime.now().toUtc().toIso8601String(),
        );
      }
    }
    return count;
  }

  Future<int> deleteReminder(int id) async {
    final db = await _db;
    final rows = await db.query('reminders', where: 'id = ?', whereArgs: [id], limit: 1);
    if (rows.isNotEmpty) {
      final r = Reminder.fromRow(rows.first);
      await OutboxRecorder.record(
        db,
        table: 'reminders',
        localRowId: id,
        payload: r.toRow(includeId: false),
        createdAt: r.createdAt,
        updatedAt: DateTime.now().toUtc().toIso8601String(),
        isDeleted: true,
      );
    }
    return db.delete('reminders', where: 'id = ?', whereArgs: [id]);
  }
}
