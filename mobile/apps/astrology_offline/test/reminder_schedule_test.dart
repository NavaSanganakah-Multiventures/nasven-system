// Which reminders become alarms, and when — the policy, tested without a phone.

import 'package:flutter_test/flutter_test.dart';
import 'package:nasven_astrology_offline/data/reminder.dart';
import 'package:nasven_astrology_offline/notifications/reminder_schedule.dart';

Reminder reminder({
  int? id = 1,
  int? clientId,
  required String dueOn,
  String kind = 'followup',
  String? note,
  bool isDone = false,
}) => Reminder(
  id: id,
  clientId: clientId,
  dueOn: dueOn,
  kind: kind,
  note: note,
  isDone: isDone,
  createdAt: '2026-11-01T00:00:00Z',
);

void main() {
  final now = DateTime(2026, 11, 22, 10, 0);

  group('ReminderSchedule.build', () {
    test('a future reminder becomes one alarm at 09:00 local', () {
      final slots = ReminderSchedule.build([reminder(dueOn: '2026-12-01')], now: now);

      expect(slots, hasLength(1));
      expect(slots.single.fireAt, DateTime(2026, 12, 1, ReminderSchedule.hourOfDay));
      expect(slots.single.notificationId, ReminderSchedule.notificationIdFor(1));
    });

    test('a reminder already marked done is never scheduled', () {
      final slots = ReminderSchedule.build(
        [reminder(dueOn: '2026-12-01', isDone: true)],
        now: now,
      );
      expect(slots, isEmpty);
    });

    test('a due date that has passed is dropped, not rung late', () {
      final slots = ReminderSchedule.build([reminder(dueOn: '2026-11-20')], now: now);
      expect(slots, isEmpty);
    });

    test('today rings only while the morning has not passed', () {
      final early = ReminderSchedule.build([reminder(dueOn: '2026-11-22')], now: now);
      expect(early, isEmpty, reason: '09:00 has passed at 10:00');

      final beforeNine = ReminderSchedule.build(
        [reminder(dueOn: '2026-11-22')],
        now: DateTime(2026, 11, 22, 8, 30),
      );
      expect(beforeNine, hasLength(1));
    });

    test('notification ids are stable, so a reschedule replaces the alarm', () {
      final a = ReminderSchedule.build([reminder(id: 7, dueOn: '2026-12-01')], now: now);
      final b = ReminderSchedule.build([reminder(id: 7, dueOn: '2026-12-02')], now: now);
      expect(a.single.notificationId, b.single.notificationId);
      expect(a.single.notificationId, isNot(ReminderSchedule.notificationIdFor(8)));
    });

    test('the client name reaches the title when it is known', () {
      final slots = ReminderSchedule.build(
        [reminder(dueOn: '2026-12-01', clientId: 5, kind: 'birthday')],
        now: now,
        clientNames: const {5: 'Test Jataka'},
      );
      expect(slots.single.title, contains('Test Jataka'));
      expect(slots.single.title, contains('जन्मदिन'));
    });

    test('a note becomes the body, and the due date is the fallback', () {
      final withNote = ReminderSchedule.build(
        [reminder(dueOn: '2026-12-01', note: 'फ़ोन करना है')],
        now: now,
      );
      expect(withNote.single.body, 'फ़ोन करना है');

      final withoutNote = ReminderSchedule.build([reminder(dueOn: '2026-12-01')], now: now);
      expect(withoutNote.single.body, '2026-12-01');
    });

    test('a malformed or impossible date is skipped, not crashed on', () {
      for (final bad in ['not-a-date', '2026-13-01', '2026-02-30', '01-12-2026', '']) {
        final slots = ReminderSchedule.build([reminder(dueOn: bad)], now: now);
        expect(slots, isEmpty, reason: 'accepted bad date "$bad"');
      }
    });

    test('a reminder with no row id cannot be scheduled', () {
      final slots = ReminderSchedule.build([reminder(id: null, dueOn: '2026-12-01')], now: now);
      expect(slots, isEmpty);
    });

    test('alarms come back in firing order', () {
      final slots = ReminderSchedule.build([
        reminder(id: 1, dueOn: '2026-12-20'),
        reminder(id: 2, dueOn: '2026-11-25'),
        reminder(id: 3, dueOn: '2026-12-01'),
      ], now: now);

      expect(slots.map((s) => s.reminderId), [2, 3, 1]);
    });
  });
}
