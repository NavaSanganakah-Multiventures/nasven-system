import 'api_client.dart';
import 'endpoints.dart';

/// Profile + plan/quota API (`/api/v1/astrology/*`).
class AstrologyApi {
  AstrologyApi._();

  static final _dio = ApiClient.dio;

  /// GET /astrology/profile - account, plan tier and remaining quota.
  static Future<Map<String, dynamic>> fetchProfile() async {
    final res = await _dio.get(Endpoints.profile);
    return ApiClient.unwrap(res) as Map<String, dynamic>;
  }

  /// GET /astrology/plans - purchasable catalog (free/pro/acharya/...).
  static Future<List<dynamic>> fetchPlans() async {
    final res = await _dio.get(Endpoints.plans);
    return (ApiClient.unwrap(res) as Map<String, dynamic>)['plans']
        as List<dynamic>;
  }
}
