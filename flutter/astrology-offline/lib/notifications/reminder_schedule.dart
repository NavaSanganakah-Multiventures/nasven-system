// When a reminder should ring — pure policy, no plugin, no clock of its own.
//
// The reminders table and the reminders screen existed but nothing ever
// scheduled a notification, so a reminder was a row an astrologer had to
// remember to look at. This file decides *what* to schedule; the plugin call
// that does it lives in `notification_service.dart`.

import '../data/reminder.dart';

/// One alarm to hand to the OS.
class ReminderSlot {
  const ReminderSlot({
    required this.reminderId,
    required this.notificationId,
    required this.fireAt,
    required this.title,
    required this.body,
  });

  final int reminderId;

  /// Stable per reminder, so re-scheduling replaces the old alarm instead of
  /// stacking a duplicate on top of it.
  final int notificationId;

  /// Device-local instant the notification fires.
  final DateTime fireAt;

  final String title;
  final String body;
}

class ReminderSchedule {
  const ReminderSchedule._();

  /// Reminders ring in the morning, not at midnight: an astrologer reads them
  /// with tea, not at 00:00.
  static const int hourOfDay = 9;

  /// Reminder rowids start at 1; the offset keeps notification ids clear of any
  /// other channel the app may use later.
  static const int notificationIdBase = 100000;

  static int notificationIdFor(int reminderId) => notificationIdBase + reminderId;

  /// Builds the alarms for [reminders] at [now].
  ///
  /// Skipped on purpose:
  /// * a reminder already marked done;
  /// * a due date that cannot be parsed — a bad row must not crash the app;
  /// * a moment that has already passed (nothing to warn about).
  ///
  /// [clientNames] is only used for the notification text.
  static List<ReminderSlot> build(
    List<Reminder> reminders, {
    required DateTime now,
    Map<int, String> clientNames = const <int, String>{},
  }) {
    final slots = <ReminderSlot>[];

    for (final reminder in reminders) {
      if (reminder.isDone) continue;
      final id = reminder.id;
      if (id == null) continue;

      final due = _parseDate(reminder.dueOn);
      if (due == null) continue;

      final fireAt = DateTime(due.year, due.month, due.day, hourOfDay);
      if (!fireAt.isAfter(now)) continue;

      final clientName = reminder.clientId == null ? null : clientNames[reminder.clientId];
      final title = clientName == null
          ? 'स्मरण: ${reminder.kindHindi}'
          : '${reminder.kindHindi} — $clientName';
      final note = reminder.note?.trim();
      final body = (note == null || note.isEmpty) ? reminder.dueOn : note;

      slots.add(
        ReminderSlot(
          reminderId: id,
          notificationId: notificationIdFor(id),
          fireAt: fireAt,
          title: title,
          body: body,
        ),
      );
    }

    slots.sort((a, b) => a.fireAt.compareTo(b.fireAt));
    return slots;
  }

  /// `YYYY-MM-DD` only, as the schema stores it.
  static DateTime? _parseDate(String value) {
    final match = RegExp(r'^(\d{4})-(\d{2})-(\d{2})$').firstMatch(value.trim());
    if (match == null) return null;
    final year = int.parse(match.group(1)!);
    final month = int.parse(match.group(2)!);
    final day = int.parse(match.group(3)!);
    if (month < 1 || month > 12 || day < 1 || day > 31) return null;
    final parsed = DateTime(year, month, day);
    // DateTime silently rolls 2026-02-30 into March; reject that instead.
    if (parsed.year != year || parsed.month != month || parsed.day != day) return null;
    return parsed;
  }
}
