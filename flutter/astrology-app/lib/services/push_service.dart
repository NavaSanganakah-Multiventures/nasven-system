import 'dart:async';

import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/foundation.dart';

import '../api/notifications_api.dart';

/// Optional FCM push-notification token sync for the Android app.
///
/// Auth, database, and API hosting stay 100% sovereign on api.nasven.com.
/// If `google-services.json` is absent (e.g. local dev or widget tests),
/// initialization fails silently and in-app notifications continue working.
class PushService {
  PushService._();

  static const String _appVersion = '0.7.3+10';

  static Future<bool>? _initFuture;
  static bool _initialized = false;
  static StreamSubscription<String>? _refreshSub;
  static int _generation = 0;

  static Future<bool> _ensureInitialized() {
    if (_initialized) return Future<bool>.value(true);
    return _initFuture ??= () async {
      try {
        if (Firebase.apps.isEmpty) {
          await Firebase.initializeApp();
        }
        _initialized = true;
        return true;
      } catch (e) {
        // Clear cached future so a transient init failure can retry later.
        _initFuture = null;
        debugPrint('[push] Firebase unavailable: ${e.runtimeType}');
        return false;
      }
    }();
  }

  /// Requests permission, subscribes to token refreshes, and registers the
  /// current FCM token while the user remains signed in.
  static Future<void> syncToken() async {
    if (kIsWeb || defaultTargetPlatform != TargetPlatform.android) return;
    final int gen = _generation;

    final bool ready = await _ensureInitialized();
    if (!ready || gen != _generation) return;

    try {
      final FirebaseMessaging messaging = FirebaseMessaging.instance;
      final NotificationSettings settings = await messaging.requestPermission();
      if (gen != _generation) return;
      if (settings.authorizationStatus == AuthorizationStatus.denied) return;

      // Subscribe before getToken()/register so refreshes in that window are not missed.
      await _refreshSub?.cancel();
      if (gen != _generation) return;
      _refreshSub = messaging.onTokenRefresh.listen(
        (String refreshed) {
          if (gen != _generation || refreshed.isEmpty) return;
          unawaited(_register(refreshed, gen));
        },
        onError: (Object e) {
          debugPrint('[push] token refresh error: ${e.runtimeType}');
        },
      );

      final String? token = await messaging.getToken();
      if (gen != _generation) return;
      if (token != null && token.isNotEmpty) {
        await _register(token, gen);
      }
    } catch (e) {
      debugPrint('[push] sync skipped: ${e.runtimeType}');
    }
  }

  static Future<void> _register(String token, int gen) async {
    if (gen != _generation) return;
    try {
      await NotificationsApi.registerPushToken(
        token,
        platform: 'android',
        appVersion: _appVersion,
      );
    } catch (e) {
      // Never log the FCM registration token.
      debugPrint('[push] token registration failed: ${e.runtimeType}');
    }
  }

  /// Cancels token-refresh listening, invalidates any in-flight sync, and
  /// optionally deletes the device FCM token so signed-out accounts stop
  /// receiving pushes immediately.
  static Future<void> reset({bool deleteToken = false}) async {
    _generation++;
    final StreamSubscription<String>? sub = _refreshSub;
    _refreshSub = null;
    await sub?.cancel();
    if (deleteToken && _initialized) {
      try {
        await FirebaseMessaging.instance.deleteToken();
      } catch (e) {
        debugPrint('[push] token delete failed: ${e.runtimeType}');
      }
    }
  }
}
