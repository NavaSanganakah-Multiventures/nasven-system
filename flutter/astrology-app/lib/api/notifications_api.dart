import 'package:flutter/material.dart';

import 'api_client.dart';
import 'endpoints.dart';

/// One in-app notification row from the backend feed.
class AppNotification {
  const AppNotification({
    required this.id,
    required this.type,
    required this.title,
    required this.body,
    required this.createdAt,
    this.read = false,
  });

  final String id;
  final String type;
  final String title;
  final String body;
  final DateTime createdAt;
  final bool read;

  factory AppNotification.fromJson(Map<String, dynamic> json) {
    return AppNotification(
      id: json['id'] as String,
      type: json['type'] as String? ?? 'GENERAL',
      title: json['title'] as String? ?? '',
      body: json['body'] as String? ?? '',
      createdAt:
          DateTime.tryParse(json['created_at'] as String? ?? '') ??
              DateTime.now(),
      read: json['read_at'] != null,
    );
  }

  /// Leading icon per notification type.
  IconData get icon => switch (type) {
        'BOOKING_CONFIRMED' => Icons.event_available,
        'BOOKING_CANCELLED' => Icons.event_busy,
        'BOOKING_REMINDER' => Icons.alarm,
        'PAYMENT_SUCCESS' => Icons.payments_outlined,
        'PLAN_ACTIVATED' => Icons.workspace_premium,
        'REVIEW_RECEIVED' => Icons.star,
        'ASTROLOGER_VERIFIED' => Icons.verified,
        _ => Icons.notifications,
      };
}

/// In-app notification feed + FCM push-token registration
/// (`/api/v1/astrology/notifications`).
class NotificationsApi {
  NotificationsApi._();

  static final _dio = ApiClient.dio;

  /// GET /notifications — latest feed + unread count.
  static Future<({List<AppNotification> items, int unread})> fetchFeed(
      {int limit = 50}) async {
    final res = await _dio
        .get(Endpoints.notifications, queryParameters: {'limit': limit});
    final data = ApiClient.unwrap(res) as Map<String, dynamic>;
    final rows = (data['notifications'] as List<dynamic>? ?? [])
        .map((r) => AppNotification.fromJson(r as Map<String, dynamic>))
        .toList();
    return (items: rows, unread: (data['unread'] as num?)?.toInt() ?? 0);
  }

  /// Just the unread badge count (cheap call for the home bell).
  static Future<int> fetchUnreadCount() async {
    final feed = await fetchFeed(limit: 30);
    return feed.unread;
  }

  /// PATCH /notifications/:id/read — mark a single notification read.
  static Future<void> markRead(String id) async {
    final res = await _dio.patch(Endpoints.notificationRead(id));
    ApiClient.unwrap(res);
  }

  /// POST /notifications/read-all — returns how many rows were marked.
  static Future<int> markAllRead() async {
    final res = await _dio.post(Endpoints.notificationsReadAll);
    final data = ApiClient.unwrap(res) as Map<String, dynamic>;
    return (data['marked'] as num?)?.toInt() ?? 0;
  }

  /// POST /notifications/token — register/refresh this device's FCM token.
  static Future<void> registerPushToken(
    String fcmToken, {
    String platform = 'android',
    String? appVersion,
  }) async {
    final res = await _dio.post(Endpoints.pushToken, data: {
      'fcmToken': fcmToken,
      'platform': platform,
      if (appVersion != null) 'appVersion': appVersion,
    });
    ApiClient.unwrap(res);
  }
}
