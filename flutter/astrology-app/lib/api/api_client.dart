import 'dart:math';

import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

import 'endpoints.dart';

/// Thrown whenever the NASVEN API answers `{ success: false }`.
class ApiException implements Exception {
  const ApiException(this.code, this.message);

  final String code;
  final String message;

  @override
  String toString() => message;
}

/// One shared Dio with the token header and a 401->refresh->retry interceptor.
class ApiClient {
  ApiClient._();

  static const _storage = FlutterSecureStorage();
  static const _accessTokenKey = 'nasven_access_token';
  static const _refreshTokenKey = 'nasven_refresh_token';
  static const _deviceIdKey = 'nasven_device_id';
  static final RegExp _deviceIdPattern = RegExp(r'^[A-Za-z0-9._:-]{8,128}$');
  static String? _cachedDeviceId;

  /// Called when a 401 refresh fails so UI state returns to login cleanly.
  static void Function()? onSessionExpired;
  static Future<String?>? _refreshInFlight;

  static final Dio dio = _build();

  static Future<String?> _refreshAccessToken() {
    final existing = _refreshInFlight;
    if (existing != null) return existing;

    final future = () async {
      final refreshToken = await getRefreshToken();
      if (refreshToken == null || refreshToken.isEmpty) return null;
      try {
        final refreshed = await dio.post<dynamic>(
          Endpoints.refresh,
          data: {'refreshToken': refreshToken},
        );
        final body = refreshed.data;
        if (body is Map && body['success'] == true && body['data'] is Map) {
          final tokens = body['data'] as Map;
          final newAccess = tokens['accessToken'] as String?;
          final newRefresh =
              (tokens['refreshToken'] as String?) ?? refreshToken;
          if (newAccess != null && newAccess.isNotEmpty) {
            await saveTokens(newAccess, newRefresh);
            return newAccess;
          }
        }
      } catch (_) {
        // Refresh failed; fall through to token cleanup below.
      }
      return null;
    }();

    _refreshInFlight = future;
    future.whenComplete(() {
      if (identical(_refreshInFlight, future)) {
        _refreshInFlight = null;
      }
    });
    return future;
  }

  static Dio _build() {
    final dio = Dio(
      BaseOptions(
        baseUrl: Endpoints.baseUrl,
        connectTimeout: const Duration(seconds: 15),
        receiveTimeout: const Duration(seconds: 20),
        headers: {'Content-Type': 'application/json'},
        // Treat 401 as an error so onError triggers silent token refresh.
        validateStatus: (status) =>
            status != null && status != 401 && status < 500,
      ),
    );
    dio.interceptors.add(InterceptorsWrapper(
      onRequest: (options, handler) async {
        options.headers['X-Device-Id'] = await getDeviceId();
        options.headers['X-Client-Platform'] = _platform;
        final token = await getAccessToken();
        if (token != null && options.path != Endpoints.refresh) {
          options.headers['Authorization'] = 'Bearer $token';
        }
        handler.next(options);
      },
      onError: (error, handler) async {
        // A single silent refresh-and-retry on 401 keeps sessions alive.
        final alreadyRetried = error.requestOptions.extra['_retried'] == true;
        if (error.response?.statusCode == 401 &&
            !alreadyRetried &&
            error.requestOptions.path != Endpoints.refresh) {
          final newAccess = await _refreshAccessToken();
          if (newAccess != null) {
            error.requestOptions.extra['_retried'] = true;
            error.requestOptions.headers['Authorization'] = 'Bearer $newAccess';
            try {
              final retry = await dio.fetch(error.requestOptions);
              return handler.resolve(retry);
            } catch (retryErr) {
              if (retryErr is DioException) {
                return handler.next(retryErr);
              }
              return handler.next(
                DioException(
                  requestOptions: error.requestOptions,
                  error: retryErr,
                  message: retryErr.toString(),
                ),
              );
            }
          }
          await clearTokens();
          onSessionExpired?.call();
        }
        handler.next(error);
      },
    ));
    return dio;
  }

  /// Unwraps the `{ success, data }` envelope and raises [ApiException] on
  /// `{ success: false, error: { code, message } }`.
  static dynamic unwrap(Response<dynamic> response) {
    final body = response.data;
    if (body is Map && body['success'] == true) return body['data'];
    if (body is Map &&
        body['error'] is Map &&
        body['error']['message'] != null) {
      throw ApiException(
        (body['error']['code'] as String?) ?? 'API_ERROR',
        body['error']['message'] as String,
      );
    }
    if (response.statusCode != null && response.statusCode! >= 400) {
      throw ApiException('HTTP_${response.statusCode}',
          'सर्वर त्रुटि (HTTP ${response.statusCode})।');
    }
    throw const ApiException('INVALID_RESPONSE', 'अमान्य सर्वर उत्तर।');
  }

  // ---- device identity (display/grouping only, never a credential) ----
  static Future<String> getDeviceId() async {
    final cached = _cachedDeviceId;
    if (cached != null) return cached;
    try {
      final stored = await _storage.read(key: _deviceIdKey);
      if (stored != null && _deviceIdPattern.hasMatch(stored)) {
        _cachedDeviceId = stored;
        return stored;
      }
    } catch (_) {
      // Secure storage unavailable: keep going with an in-memory id.
    }
    final generated = _generateDeviceId();
    _cachedDeviceId = generated;
    try {
      await _storage.write(key: _deviceIdKey, value: generated);
    } catch (_) {
      // Not fatal: the device id only affects the device list.
    }
    return generated;
  }

  static String _generateDeviceId() {
    final rand = Random.secure();
    final bytes = List<int>.generate(16, (_) => rand.nextInt(256));
    final hex = bytes.map((b) => b.toRadixString(16).padLeft(2, '0')).join();
    return 'app-$hex';
  }

  static String get _platform {
    switch (defaultTargetPlatform) {
      case TargetPlatform.android:
        return 'android';
      case TargetPlatform.iOS:
        return 'ios';
      case TargetPlatform.macOS:
      case TargetPlatform.windows:
      case TargetPlatform.linux:
        return 'desktop';
      default:
        return 'android';
    }
  }

  // ---- token storage (encrypted) ----
  static Future<String?> getAccessToken() =>
      _storage.read(key: _accessTokenKey);
  static Future<String?> getRefreshToken() =>
      _storage.read(key: _refreshTokenKey);
  static Future<void> saveTokens(String access, String refresh) async {
    await _storage.write(key: _accessTokenKey, value: access);
    await _storage.write(key: _refreshTokenKey, value: refresh);
  }
  static Future<void> clearTokens() async {
    await _storage.delete(key: _accessTokenKey);
    await _storage.delete(key: _refreshTokenKey);
  }
}
