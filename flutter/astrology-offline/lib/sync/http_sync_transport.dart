// Rule 17 §4.4 HTTPS Wire Transport for `/api/v1/mobile/sync/*`.
// Zero third-party HTTP dependencies: uses dart:io HttpClient directly so
// pubspec.lock remains pinned and offline builds stay self-contained.

import 'dart:convert';
import 'dart:io';

import 'sync_envelope.dart';
import 'sync_transport.dart';

class HttpSyncTransport implements SyncTransport {
  HttpSyncTransport({
    required this.baseUrl,
    required this.accessToken,
    required this.deviceId,
    this.appName = 'astrology_offline',
    this.timeout = const Duration(seconds: 20),
    HttpClient? client,
  }) : _client = client;

  final String baseUrl;
  final String accessToken;
  final String deviceId;
  final String appName;
  final Duration timeout;
  final HttpClient? _client;

  Uri _buildUri(String path, [Map<String, String>? query]) {
    final raw = baseUrl.endsWith('/') ? baseUrl.substring(0, baseUrl.length - 1) : baseUrl;
    final parsed = Uri.parse('$raw$path');
    final isLoopback = parsed.host == '127.0.0.1' || parsed.host == 'localhost';
    if (parsed.scheme != 'https' && !isLoopback) {
      throw const SyncTransportException('Rule 17 §4.4 requires HTTPS for cloud sync.');
    }
    return query == null ? parsed : parsed.replace(queryParameters: query);
  }

  Future<Map<String, Object?>> _request(
    String method,
    Uri uri, {
    Map<String, Object?>? body,
  }) async {
    if (accessToken.trim().isEmpty) {
      throw const SyncTransportException('Missing Bearer access token for cloud sync.');
    }
    final client = _client ?? HttpClient();
    client.connectionTimeout = timeout;
    try {
      final req = await client.openUrl(method, uri).timeout(timeout);
      req.headers.set(HttpHeaders.authorizationHeader, 'Bearer $accessToken');
      req.headers.set(HttpHeaders.acceptHeader, 'application/json');
      if (deviceId.trim().isNotEmpty) {
        req.headers.set('X-Device-ID', deviceId.trim());
      }
      if (body != null) {
        req.headers.contentType = ContentType.json;
        req.write(jsonEncode(body));
      }
      final res = await req.close().timeout(timeout);
      final rawBody = await res.transform(utf8.decoder).join().timeout(timeout);
      final decoded = jsonDecode(rawBody);
      if (decoded is! Map) {
        throw SyncTransportException('Invalid sync response (HTTP ${res.statusCode})');
      }
      final map = decoded.cast<String, Object?>();
      if (res.statusCode < 200 || res.statusCode >= 300 || map['success'] != true) {
        final err = (map['error'] as Map?)?.cast<String, Object?>();
        final msg = (err?['message'] as String?) ?? 'HTTP ${res.statusCode}';
        throw SyncTransportException(msg);
      }
      return (map['data'] as Map?)?.cast<String, Object?>() ?? const <String, Object?>{};
    } on SyncTransportException {
      rethrow;
    } catch (e) {
      throw SyncTransportException('Sync request failed: $e');
    } finally {
      if (_client == null) client.close(force: true);
    }
  }

  @override
  Future<SyncPushResult> push({
    required String orgId,
    required List<SyncEnvelope> changes,
  }) async {
    final data = await _request(
      'POST',
      _buildUri('/api/v1/mobile/sync/push'),
      body: <String, Object?>{
        'app': appName,
        'orgId': orgId,
        'deviceId': deviceId,
        'changes': changes.map((e) => e.toJson()).toList(),
      },
    );
    final accepted = ((data['accepted'] as List?) ?? const []).map((e) => '$e').toList();
    final rejected = ((data['rejected'] as List?) ?? const []).map((e) => '$e').toList();
    return SyncPushResult(
      accepted: accepted,
      rejected: rejected,
      serverTime: data['serverTime'] as String?,
    );
  }

  @override
  Future<SyncPullResult> pull({required String orgId, required String? since}) async {
    final query = <String, String>{'app': appName, 'orgId': orgId};
    if (since != null && since.trim().isNotEmpty) query['since'] = since.trim();
    final data = await _request('GET', _buildUri('/api/v1/mobile/sync/pull', query));
    final rawChanges = (data['changes'] as List?) ?? const [];
    final changes = rawChanges
        .whereType<Map<Object?, Object?>>()
        .map((m) => SyncEnvelope.fromJson(m.cast<String, Object?>()))
        .toList();
    return SyncPullResult(
      changes: changes,
      serverTime: data['serverTime'] as String?,
    );
  }

  /// Explicit user-initiated sign-in for Rule 17 Cloud Sync. Returns orgId + accessToken.
  static Future<({String orgId, String accessToken})> loginWithPassword({
    required String baseUrl,
    required String email,
    required String password,
    Duration timeout = const Duration(seconds: 20),
  }) async {
    final raw = baseUrl.endsWith('/') ? baseUrl.substring(0, baseUrl.length - 1) : baseUrl;
    final uri = Uri.parse('$raw/api/v1/auth/login');
    final isLoopback = uri.host == '127.0.0.1' || uri.host == 'localhost';
    if (uri.scheme != 'https' && !isLoopback) {
      throw const SyncTransportException('Rule 17 §4.4 requires HTTPS for login.');
    }
    final client = HttpClient()..connectionTimeout = timeout;
    try {
      final req = await client.postUrl(uri).timeout(timeout);
      req.headers.contentType = ContentType.json;
      req.headers.set(HttpHeaders.acceptHeader, 'application/json');
      req.write(jsonEncode({'email': email.trim(), 'password': password}));
      final res = await req.close().timeout(timeout);
      final body = await res.transform(utf8.decoder).join().timeout(timeout);
      final map = (jsonDecode(body) as Map).cast<String, Object?>();
      if (res.statusCode < 200 || res.statusCode >= 300 || map['success'] != true) {
        final err = (map['error'] as Map?)?.cast<String, Object?>();
        throw SyncTransportException((err?['message'] as String?) ?? 'लॉगिन विफल');
      }
      final data = (map['data'] as Map?)?.cast<String, Object?>() ?? const {};
      if (data['requiresTwoFactor'] == true) {
        throw const SyncTransportException('2FA सक्रिय है — वेब पोर्टल से सत्र जोड़ें।');
      }
      final tokens = (data['tokens'] as Map?)?.cast<String, Object?>() ?? const {};
      final user = (data['user'] as Map?)?.cast<String, Object?>() ?? const {};
      final token = (tokens['accessToken'] as String?) ?? '';
      final orgId = (data['activeOrgId'] as String?) ?? (user['orgId'] as String?) ?? '';
      if (token.isEmpty || orgId.isEmpty) {
        throw const SyncTransportException('लॉगिन उत्तर में टोकन या संगठन ID अनुपस्थित है।');
      }
      return (orgId: orgId, accessToken: token);
    } on SyncTransportException {
      rethrow;
    } catch (e) {
      throw SyncTransportException('लॉगिन अनुरोध विफल: $e');
    } finally {
      client.close(force: true);
    }
  }
}
