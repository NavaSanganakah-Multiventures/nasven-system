// Loads the reminders that exist right now and hands them to the scheduler.
//
// Called on app start and whenever the reminders screen reloads, so a reminder
// added in the consultation form still rings even if the astrologer never opens
// the reminders hub again.

import 'package:flutter/foundation.dart';

import '../data/client_repository.dart';
import '../data/crm_repository.dart';
import 'notification_service.dart';
import 'reminder_schedule.dart';

class ReminderSync {
  ReminderSync({
    CrmRepository? crm,
    ClientRepository? clients,
    NotificationService? notifications,
  }) : _crm = crm ?? CrmRepository(),
       _clients = clients ?? ClientRepository(),
       _notifications = notifications ?? NotificationService.instance;

  final CrmRepository _crm;
  final ClientRepository _clients;
  final NotificationService _notifications;

  /// Returns how many alarms are now scheduled. Never throws: a reminder that
  /// cannot be scheduled must not take the app down with it.
  Future<int> run({DateTime? now}) async {
    try {
      final reminders = await _crm.getReminders();
      final clients = await _clients.getClients(showArchived: true);
      final names = <int, String>{
        for (final client in clients)
          if (client.id != null) client.id!: client.name,
      };

      final slots = ReminderSchedule.build(
        reminders,
        now: now ?? DateTime.now(),
        clientNames: names,
      );
      return await _notifications.syncReminders(slots);
    } catch (error) {
      if (kDebugMode) {
        debugPrint('reminder sync failed: $error');
      }
      return 0;
    }
  }
}
