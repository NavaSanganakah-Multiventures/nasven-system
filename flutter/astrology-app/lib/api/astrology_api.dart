import 'dart:convert';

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
    final raw = res.data?.toString() ?? '';
    if ((res.statusCode ?? 200) >= 400 || !raw.trimLeft().startsWith('<')) {
      try {
        final decoded = jsonDecode(raw);
        if (decoded is Map &&
            decoded['error'] is Map &&
            decoded['error']['message'] != null) {
          throw ApiException(
            (decoded['error']['code'] as String?) ?? 'CHART_ERROR',
            decoded['error']['message'] as String,
          );
        }
      } catch (e) {
        if (e is ApiException) rethrow;
      }
      throw ApiException(
        'HTTP_${res.statusCode ?? 500}',
        'कुंडली चार्ट लोड नहीं हो सका। कृपया पुनः प्रयास करें।',
      );
    }
    return raw;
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

  /// GET /astrologers - verified astrologer discovery.
  static Future<List<dynamic>> listAstrologers() async {
    final res = await _dio.get(Endpoints.astrologers);
    return (ApiClient.unwrap(res) as Map<String, dynamic>)['astrologers']
        as List<dynamic>;
  }

  /// GET /astrologers/:id - profile, services and reviews.
  static Future<Map<String, dynamic>> fetchAstrologer(String id) async {
    final res = await _dio.get('${Endpoints.astrologers}/$id');
    return ApiClient.unwrap(res) as Map<String, dynamic>;
  }

  /// GET /astrologers/:id/availability?date=YYYY-MM-DD - open slots.
  static Future<Map<String, dynamic>> fetchAstrologerAvailability(
    String id,
    String date,
  ) async {
    final res = await _dio.get(
      '${Endpoints.astrologers}/$id/availability',
      queryParameters: {'date': date},
    );
    return ApiClient.unwrap(res) as Map<String, dynamic>;
  }

  /// POST /consultations - book a marketplace session.
  static Future<Map<String, dynamic>> bookConsultation({
    required String astrologerId,
    required String astrologerServiceId,
    required String clientName,
    required String phone,
    String? email,
    required String topic,
    required String consultationMode,
    required String preferredDate,
    required String preferredSlot,
  }) async {
    final res = await _dio.post(Endpoints.consultations, data: {
      'astrologerId': astrologerId,
      'astrologerServiceId': astrologerServiceId,
      'clientName': clientName,
      'phone': phone,
      if (email != null && email.isNotEmpty) 'email': email,
      'topic': topic,
      'consultationMode': consultationMode,
      'preferredDate': preferredDate,
      'preferredSlot': preferredSlot,
    });
    return ApiClient.unwrap(res) as Map<String, dynamic>;
  }

  /// POST /astrologers/reviews - submit a rating for a COMPLETED session.
  static Future<Map<String, dynamic>> submitReview(
    String appointmentId,
    int rating,
    String? comment,
  ) async {
    final res = await _dio.post(Endpoints.reviews, data: {
      'appointmentId': appointmentId,
      'rating': rating,
      if (comment != null && comment.isNotEmpty) 'comment': comment,
    });
    return ApiClient.unwrap(res) as Map<String, dynamic>;
  }

  /// GET /consultations/mine - my appointments.
  static Future<List<dynamic>> myConsultations() async {
    final res = await _dio.get(Endpoints.myConsultations);
    return (ApiClient.unwrap(res) as Map<String, dynamic>)['appointments']
        as List<dynamic>;
  }

  /// Generic calculation POST for any birth-details tool (yogas, doshas,
  /// sadesati, gochar, ashtakvarga, ...). [extra] adds tool-specific fields.
  static Future<Map<String, dynamic>> postCalc(
    String path,
    BirthDetails b, [
    Map<String, dynamic> extra = const {},
  ]) async {
    final res = await _dio.post(path, data: {...b.toApiBody(), ...extra});
    return ApiClient.unwrap(res) as Map<String, dynamic>;
  }

  /// POST /numerology - needs the person's name as well.
  static Future<Map<String, dynamic>> calculateNumerology(
    BirthDetails b,
    String name,
  ) =>
      postCalc(Endpoints.numerology, b, {'name': name});

  /// POST /muhurat/choghadiya - date + place (no birth time needed).
  static Future<Map<String, dynamic>> calculateChoghadiya(
    int year,
    int month,
    int day,
    City city,
  ) async {
    final res = await _dio.post(Endpoints.choghadiya, data: {
      'year': year,
      'month': month,
      'day': day,
      'timezoneOffset': city.tz,
      'latitude': city.lat,
      'longitude': city.lon,
    });
    return ApiClient.unwrap(res) as Map<String, dynamic>;
  }

  /// POST /reports/deep - enqueue the deep-analysis PDF job.
  static Future<Map<String, dynamic>> generateDeepReport(
    BirthDetails b,
    String nativeName,
  ) async {
    final res = await _dio.post(Endpoints.deepReport, data: {
      ...b.toApiBody(),
      'nativeName': nativeName,
      'place': b.city.nameHindi,
    });
    return ApiClient.unwrap(res) as Map<String, dynamic>;
  }

  /// GET /reports/:job_id - poll job status until downloadUrl appears.
  static Future<Map<String, dynamic>> fetchReportStatus(String jobId) async {
    final res = await _dio.get(Endpoints.reportStatus(jobId));
    return ApiClient.unwrap(res) as Map<String, dynamic>;
  }
}
