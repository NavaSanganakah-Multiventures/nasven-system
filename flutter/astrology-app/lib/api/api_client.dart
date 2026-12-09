import 'package:dio/dio.dart';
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

  static final Dio dio = _build();

  static Dio _build() {
    final dio = Dio(
      BaseOptions(
        baseUrl: Endpoints.baseUrl,
        connectTimeout: const Duration(seconds: 15),
        receiveTimeout: const Duration(seconds: 20),
        headers: {'Content-Type': 'application/json'},
        validateStatus: (status) => status != null && status < 500,
      ),
    );
    dio.interceptors.add(InterceptorsWrapper(
      onRequest: (options, handler) async {
        final token = await getAccessToken();
        if (token != null && options.path != Endpoints.refresh) {
          options.headers['Authorization'] = 'Bearer $token';
        }
        handler.next(options);
      },
      onError: (error, handler) async {
        // A single silent refresh-and-retry on 401 keeps sessions alive.
        if (error.response?.statusCode == 401 &&
            error.requestOptions.path != Endpoints.refresh &&
            await getRefreshToken() != null) {
          try {
            final refreshed = await dio.post<dynamic>(
              Endpoints.refresh,
              data: {'refreshToken': await getRefreshToken()},
            );
            if (refreshed.data['success'] == true) {
              final tokens = refreshed.data['data'] as Map<String, dynamic>;
              final newAccess = tokens['accessToken'] as String;
              final newRefresh = (tokens['refreshToken'] as String?) ??
                  (await getRefreshToken())!;
              await saveTokens(newAccess, newRefresh);
              final retry = await dio.fetch(error.requestOptions);
              return handler.resolve(retry);
            }
          } catch (_) {
            // fall through to the 401 below
          }
          await clearTokens();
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
