// Thin wrapper around the OS notification scheduler.
//
// All decisions about *what* to schedule live in `reminder_schedule.dart`; this
// file only talks to the plugin. Nothing here sends data anywhere — the alarms
// are local, which is what Rule 17 requires of an offline-first app.

import 'package:flutter/foundation.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import 'package:timezone/data/latest.dart' as tzdata;
import 'package:timezone/timezone.dart' as tz;

import 'reminder_schedule.dart';

class NotificationService {
  NotificationService({FlutterLocalNotificationsPlugin? plugin})
    : _plugin = plugin ?? FlutterLocalNotificationsPlugin();

  static final NotificationService instance = NotificationService();

  final FlutterLocalNotificationsPlugin _plugin;
  bool _ready = false;

  static const AndroidNotificationDetails _details = AndroidNotificationDetails(
    'nasven_reminders',
    'NASVEN स्मरण',
    channelDescription: 'जन्मदिन, वर्षगाँठ, फ़ॉलो-अप और मुहूर्त के स्थानीय अलर्ट',
    importance: Importance.high,
    priority: Priority.high,
  );

  AndroidFlutterLocalNotificationsPlugin? get _android =>
      _plugin.resolvePlatformSpecificImplementation<AndroidFlutterLocalNotificationsPlugin>();

  Future<void> init() async {
    if (_ready) return;
    tzdata.initializeTimeZones();
    await _plugin.initialize(
      const InitializationSettings(
        android: AndroidInitializationSettings('@mipmap/ic_launcher'),
      ),
    );
    await _android?.requestNotificationsPermission();
    _ready = true;
  }

  /// Replaces every scheduled reminder with [slots].
  ///
  /// Returns how many alarms the OS accepted. One alarm that fails must not
  /// stop the others, so failures are logged and skipped.
  Future<int> syncReminders(List<ReminderSlot> slots) async {
    await init();
    final android = _android;
    if (android == null) return 0;

    await _plugin.cancelAll();

    var scheduled = 0;
    for (final slot in slots) {
      try {
        await android.zonedSchedule(
          slot.notificationId,
          slot.title,
          slot.body,
          // The instant is already device-local; converting to UTC and
          // scheduling in UTC keeps it correct without depending on the
          // timezone database being able to name the device's zone.
          tz.TZDateTime.from(slot.fireAt.toUtc(), tz.UTC),
          const NotificationDetails(android: _details),
          androidScheduleMode: AndroidScheduleMode.inexactAllowWhileIdle,
        );
        scheduled++;
      } catch (error) {
        debugPrint('reminder ${slot.reminderId} could not be scheduled: $error');
      }
    }
    return scheduled;
  }

  Future<void> cancelAll() async {
    await _plugin.cancelAll();
  }
}
