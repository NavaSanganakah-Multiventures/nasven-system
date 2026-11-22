// Repository layer for Consultations and Reminders (CRM) in NASVEN Jyotish.

import 'package:sqflite/sqflite.dart';
import 'app_database.dart';
import 'consultation.dart';
import 'reminder.dart';

class CrmRepository {
  CrmRepository([Database? db]) : _customDb = db;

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
    return db.insert('reminders', r.toRow(includeId: false));
  }

  Future<int> setReminderDone(int id, bool done) async {
    final db = await _db;
    return db.update(
      'reminders',
      {'is_done': done ? 1 : 0},
      where: 'id = ?',
      whereArgs: [id],
    );
  }

  Future<int> deleteReminder(int id) async {
    final db = await _db;
    return db.delete('reminders', where: 'id = ?', whereArgs: [id]);
  }
}
