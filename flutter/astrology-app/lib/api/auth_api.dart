import 'api_client.dart';
import 'endpoints.dart';

/// Auth API - central SSO (register -> email OTP -> login -> optional 2FA).
class AuthApi {
  AuthApi._();

  static final _dio = ApiClient.dio;

  /// Returns either tokens (fully logged in) or a pending
  /// `requiresTwoFactor` challenge that [verifyTwoFactor] completes.
  static Future<Map<String, dynamic>> login(String email, String password) async {
    final res = await _dio.post(
      Endpoints.login,
      data: {'email': email, 'password': password},
    );
    return ApiClient.unwrap(res) as Map<String, dynamic>;
  }

  static Future<Map<String, dynamic>> register(
    String fullName,
    String email,
    String password,
  ) async {
    final res = await _dio.post(
      Endpoints.register,
      data: {'fullName': fullName, 'email': email, 'password': password},
    );
    return ApiClient.unwrap(res) as Map<String, dynamic>;
  }

  static Future<void> verifyEmail(String email, String otp) async {
    final res = await _dio.post(
      Endpoints.verifyEmail,
      data: {'email': email, 'otp': otp},
    );
    ApiClient.unwrap(res);
  }

  static Future<Map<String, dynamic>> verifyTwoFactor(
    String twoFactorToken,
    String code,
  ) async {
    final res = await _dio.post(
      Endpoints.twoFactorVerify,
      data: {'twoFactorToken': twoFactorToken, 'code': code},
    );
    return ApiClient.unwrap(res) as Map<String, dynamic>;
  }

  static Future<void> resendTwoFactor(String twoFactorToken) async {
    final res = await _dio.post(
      Endpoints.twoFactorResend,
      data: {'twoFactorToken': twoFactorToken},
    );
    ApiClient.unwrap(res);
  }
}
