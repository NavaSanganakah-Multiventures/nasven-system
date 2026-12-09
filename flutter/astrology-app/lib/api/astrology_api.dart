import 'package:dio/dio.dart';

import 'api_client.dart';
import 'endpoints.dart';
import '../models/birth_details.dart';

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

  /// POST /astrology/astro - planetary positions for a birth moment.
  static Future<Map<String, dynamic>> calculateAstro(BirthDetails b) async {
    final res = await _dio.post(Endpoints.astro, data: b.toApiBody());
    return ApiClient.unwrap(res) as Map<String, dynamic>;
  }

  /// POST /astrology/chart/svg - raw SVG (North/South Indian chart).
  static Future<String> fetchChartSvg(
    BirthDetails b, {
    String style = 'north',
  }) async {
    final res = await _dio.post(
      Endpoints.chartSvg,
      data: {...b.toApiBody(), 'style': style},
      options: Options(responseType: ResponseType.plain),
    );
    return res.data.toString();
  }

  /// POST /astrology/panchang - day panchang for a city.
  static Future<Map<String, dynamic>> calculatePanchang(
    int year,
    int month,
    int day,
    City city,
  ) async {
    final res = await _dio.post(Endpoints.panchang, data: {
      'year': year,
      'month': month,
      'day': day,
      'timezoneOffset': city.tz,
      'latitude': city.lat,
      'longitude': city.lon,
    });
    return ApiClient.unwrap(res) as Map<String, dynamic>;
  }

  /// POST /astrology/matchmaking/ashtakoot - 36-guna milan.
  static Future<Map<String, dynamic>> matchAshtakoot(
    BirthDetails boy,
    BirthDetails girl,
  ) async {
    final res = await _dio.post(Endpoints.matchmaking, data: {
      'boyProfile': {'dateIST': boy.dateIST, 'lat': boy.city.lat, 'lon': boy.city.lon},
      'girlProfile': {'dateIST': girl.dateIST, 'lat': girl.city.lat, 'lon': girl.city.lon},
    });
    return ApiClient.unwrap(res) as Map<String, dynamic>;
  }

  /// POST /astrology/dasha - Vimshottari mahadasha tree (antardashas nested).
  static Future<Map<String, dynamic>> calculateDasha(
    BirthDetails b, {
    String? targetDate,
  }) async {
    final res = await _dio.post(Endpoints.dasha, data: {
      ...b.toApiBody(),
      if (targetDate != null) 'targetDate': targetDate,
    });
    return ApiClient.unwrap(res) as Map<String, dynamic>;
  }
}
