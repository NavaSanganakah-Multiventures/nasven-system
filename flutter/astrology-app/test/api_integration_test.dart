@Tags(['integration'])
library;

import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;

/// Live API integration tests — opt-in, run against a local ephemeral server
/// (NODE_ENV=test, PORT=3000, mock DB) started by the developer:
///   NODE_ENV=test npx tsx backend/services/core-api/src/server.ts
/// Verifies the real endpoints the app calls actually respond correctly.
///
/// Tagged 'integration' so CI (`flutter test --exclude-tags=integration`)
/// never needs a backend; locally `flutter test` runs the full suite.
void main() {
  const base = 'http://localhost:3000/api/v1';

  setUpAll(() async {
    // Probe the local server; fail fast with instructions when absent.
    try {
      final probe = await http
          .get(Uri.parse('http://localhost:3000/health'))
          .timeout(const Duration(seconds: 2));
      if (probe.statusCode != 200) throw 'unreachable';
    } catch (_) {
      throw Exception(
        'No local backend on localhost:3000. '
        'Start one with: NODE_ENV=test npx tsx backend/services/core-api/src/server.ts',
      );
    }
  });

  // Test credentials — registered once below, reused for auth checks.
  var accessToken = '';

  group('health & public endpoints', () {
    test('GET /health returns UP', () async {
      final res = await http.get(Uri.parse('http://localhost:3000/health'));
      expect(res.statusCode, 200);
      expect(json.decode(res.body)['status'], 'UP');
    });

    test('GET /astrology/plans is reachable (mock DB may have none)', () async {
      final res = await http.get(Uri.parse('$base/astrology/plans'));
      // The endpoint must respond without auth; in mock DB it may 404
      // with NO_PLANS, in production it returns the catalog.
      expect(res.statusCode, anyOf(200, 404));
      final body = json.decode(res.body);
      expect(body['success'], isNotNull);
    });

    test('GET /astrology/astrologers returns a list', () async {
      final res = await http.get(Uri.parse('$base/astrology/astrologers'));
      expect(res.statusCode, 200);
      final body = json.decode(res.body);
      expect(body['success'], true);
      expect((body['data']['astrologers'] as List), isA<List<dynamic>>());
    });
  });

  group('auth', () {
    test('POST /auth/register issues a 6-digit devOtp (test env)', () async {
      final res = await http.post(
        Uri.parse('$base/auth/register'),
        headers: {'Content-Type': 'application/json'},
        body: json.encode({
          'fullName': 'API Test User',
          'email': 'apitest@nasven.test',
          'password': 'SecurePass123',
        }),
      );
      // 409 = already registered from a previous run; that's fine - the
      // login test below will get the tokens we need.
      expect(res.statusCode, anyOf(200, 201, 409));
      if (res.statusCode == 409) return;
      final body = json.decode(res.body);
      final otp = body['data']?['devOtp'] as String?;
      if (otp != null) {
        expect(otp, matches(RegExp(r'^\d{6}$')));
        final verify = await http.post(
          Uri.parse('$base/auth/verify-email'),
          headers: {'Content-Type': 'application/json'},
          body: json.encode({'email': 'apitest@nasven.test', 'otp': otp}),
        );
        expect(verify.statusCode, anyOf(200, 201));
      }
    });

    test('POST /auth/login returns tokens', () async {
      final res = await http.post(
        Uri.parse('$base/auth/login'),
        headers: {'Content-Type': 'application/json'},
        body: json.encode({'email': 'apitest@nasven.test', 'password': 'SecurePass123'}),
      );
      expect(res.statusCode, 200);
      final body = json.decode(res.body);
      expect(body['success'], true);
      final tokens = body['data']['tokens'];
      expect(tokens['accessToken'], isNotNull);
      expect(tokens['refreshToken'], isNotNull);
      accessToken = tokens['accessToken'] as String;
    });

    test('GET /astrology/profile with Bearer returns user+limits+usage', () async {
      final res = await http.get(
        Uri.parse('$base/astrology/profile'),
        headers: {'Authorization': 'Bearer $accessToken'},
      );
      expect(res.statusCode, 200);
      final body = json.decode(res.body);
      expect(body['data']['user']['email'], 'apitest@nasven.test');
      expect(body['data']['limits']['dashboard'], greaterThan(0));
      expect(body['data']['usage'], isNotNull);
    });
  });

  group('calculation endpoints (auth + API key)', () {
    test('POST /astrology/astro returns planetary positions', () async {
      final res = await http.post(
        Uri.parse('$base/astrology/astro'),
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer $accessToken',
        },
        body: json.encode({
          'year': 1995, 'month': 6, 'day': 15,
          'hour': 10, 'minute': 30,
          'timezoneOffset': 5.5,
          'latitude': 28.6139, 'longitude': 77.209,
        }),
      );
      expect(res.statusCode, 200);
      final body = json.decode(res.body);
      expect(body['data']['planets'], isNotNull);
      // The engine uses lowercase keys: lagna, sun, moon, etc.
      final planets = body['data']['planets'] as Map<String, dynamic>;
      expect(planets['lagna'], isNotNull);
      expect(planets['moon'], isNotNull);
    });

    test('POST /astrology/panchang returns 5 limbs', () async {
      final res = await http.post(
        Uri.parse('$base/astrology/panchang'),
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer $accessToken',
        },
        body: json.encode({
          'year': 2026, 'month': 12, 'day': 9,
          'timezoneOffset': 5.5,
          'latitude': 28.6139, 'longitude': 77.209,
        }),
      );
      expect(res.statusCode, 200);
      final body = json.decode(res.body);
      expect(body['data']['tithi'], isNotNull);
      expect(body['data']['nakshatra'], isNotNull);
      expect(body['data']['yoga'], isNotNull);
      expect(body['data']['karana'], isNotNull);
      expect(body['data']['vaar'], isNotNull);
    });

    test('POST /astrology/matchmaking/ashtakoot returns score', () async {
      final res = await http.post(
        Uri.parse('$base/astrology/matchmaking/ashtakoot'),
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer $accessToken',
        },
        body: json.encode({
          'boyProfile': {'dateIST': '15/06/1995, 10:30:00 AM', 'lat': 28.6, 'lon': 77.2},
          'girlProfile': {'dateIST': '20/03/1997, 14:15:00 PM', 'lat': 28.6, 'lon': 77.2},
        }),
      );
      expect(res.statusCode, 200);
      final body = json.decode(res.body);
      expect(body['data']['totalScore'], greaterThanOrEqualTo(0));
      expect(body['data']['ashtakootScore'], isNotNull);
    });

    test('POST /astrology/dasha returns mahadasha list', () async {
      final res = await http.post(
        Uri.parse('$base/astrology/dasha'),
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer $accessToken',
        },
        body: json.encode({
          'year': 1995, 'month': 6, 'day': 15,
          'hour': 10, 'minute': 30,
          'timezoneOffset': 5.5,
          'latitude': 28.6139, 'longitude': 77.209,
        }),
      );
      expect(res.statusCode, 200);
      final body = json.decode(res.body);
      expect(body['data']['dashas'], isNotNull);
      expect((body['data']['dashas'] as List).length, greaterThan(0));
    });
  });
}
