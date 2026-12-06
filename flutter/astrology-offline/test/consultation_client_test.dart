// Pure-Dart test suite for consultations and reminders.
// NASVEN Jyotish Offline.
//
// Run directly with:
//   dart run test/consultation_client_test.dart

import 'dart:io';
import 'package:nasven_astrology_offline/data/consultation.dart';
import 'package:nasven_astrology_offline/data/reminder.dart';

void main() {
  stdout.writeln('Testing consultation and reminder models...');

  // 1. Consultation serialization and fee conversion
  final cRow = <String, Object?>{
    'id': 1,
    'client_id': 10,
    'held_on': '2026-11-22',
    'mode': 'call',
    'subject': 'विवाह एवं करियर परामर्श',
    'notes': 'पुखराज रत्न व सूर्य गायत्री मंत्र का परामर्श दिया।',
    'fee_paise': 210000, // ₹ 2,100.00
    'follow_up_on': '2026-12-22',
    'status': 'done',
    'created_at': '2026-11-22T08:00:00Z',
  };

  final c = Consultation.fromRow(cRow);
  assert(c.id == 1, 'id mismatch');
  assert(c.clientId == 10, 'clientId mismatch');
  assert(c.heldOn == '2026-11-22', 'heldOn mismatch');
  assert(c.feePaise == 210000, 'feePaise mismatch');
  assert((c.feeRupees - 2100.0).abs() < 1e-4, 'feeRupees should be 2100.0');
  assert(c.modeHindi.contains('फ़ोन'), 'modeHindi should contain फ़ोन');
  assert(c.statusHindi == 'संपन्न', 'statusHindi should be संपन्न');

  final cOut = c.toRow();
  assert(cOut['fee_paise'] == 210000, 'fee_paise mismatch in toRow');
  assert(cOut['subject'] == 'विवाह एवं करियर परामर्श', 'subject mismatch');
  stdout.writeln('  PASS: Consultation model & ₹/paise conversion');

  // 2. Reminder serialization and kinds
  final rRow = <String, Object?>{
    'id': 5,
    'client_id': 10,
    'due_on': '2026-12-22',
    'kind': 'followup',
    'note': 'पुखराज धारण करने के उपरांत संपर्क करें',
    'is_done': 0,
    'created_at': '2026-11-22T08:00:00Z',
  };

  final r = Reminder.fromRow(rRow);
  assert(r.id == 5, 'reminder id mismatch');
  assert(!r.isDone, 'isDone should be false');
  assert(r.kindHindi == 'परामर्श फ़ॉलो-अप', 'kindHindi mismatch');

  final rDone = r.copyWith(isDone: true);
  assert(rDone.isDone, 'rDone should be true');
  assert(rDone.toRow()['is_done'] == 1, 'toRow is_done should be 1');
  stdout.writeln('  PASS: Reminder model & status toggling');

  stdout.writeln('\x1B[32mALL CONSULTATION & REMINDER TESTS PASSED!\x1B[0m');
}
