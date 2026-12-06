// Unit tests for Rule 17 HttpSyncTransport & RemoteRowMapper against a real loopback HttpServer.

import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:nasven_astrology_offline/data/sync_schema.dart';
import 'package:nasven_astrology_offline/sync/http_sync_transport.dart';
import 'package:nasven_astrology_offline/sync/remote_row_mapper.dart';
import 'package:nasven_astrology_offline/sync/sync_envelope.dart';
import 'package:nasven_astrology_offline/sync/sync_transport.dart';

void main() {
  test('generateUuidV4 builds valid hyphenated RFC 4122 v4 UUIDs', () {
    final a = generateUuidV4();
    final b = generateUuidV4();
    final re = RegExp(r'^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$');
    expect(re.hasMatch(a), isTrue);
    expect(a, isNot(equals(b)));
  });

  test('HttpSyncTransport rejects non-HTTPS non-loopback URLs', () async {
    final transport = HttpSyncTransport(
      baseUrl: 'http://api.nasven.com',
      accessToken: 'jwt-123',
      deviceId: 'dev-1',
    );
    await expectLater(
      () => transport.pull(orgId: 'org-1', since: null),
      throwsA(isA<SyncTransportException>()),
    );
  });

  test('HttpSyncTransport push, pull, and loginWithPassword speak NASVEN JSON envelope', () async {
    final server = await HttpServer.bind(InternetAddress.loopbackIPv4, 0);
    addTearDown(() => server.close(force: true));

    server.listen((req) async {
      final path = req.uri.path;
      final bodyStr = await utf8.decoder.bind(req).join();
      req.response.headers.contentType = ContentType.json;

      if (path == '/api/v1/auth/login') {
        req.response.write(jsonEncode({
          'success': true,
          'data': {
            'activeOrgId': '00000000-0000-0000-0000-000000000001',
            'tokens': {'accessToken': 'jwt-demo-token'},
          },
        }));
      } else if (path == '/api/v1/mobile/sync/push') {
        expect(req.headers.value(HttpHeaders.authorizationHeader), 'Bearer jwt-demo-token');
        expect(req.headers.value('x-device-id'), 'dev-9');
        final parsed = jsonDecode(bodyStr) as Map<String, dynamic>;
        expect((parsed['changes'] as List).length, 1);
        req.response.write(jsonEncode({
          'success': true,
          'data': {
            'accepted': ['550e8400-e29b-41d4-a716-446655440000'],
            'rejected': <String>[],
            'serverTime': '2026-11-30T05:00:00.000000Z',
          },
        }));
      } else if (path == '/api/v1/mobile/sync/pull') {
        expect(req.uri.queryParameters['since'], '2026-11-30T05:00:00.000000Z');
        req.response.write(jsonEncode({
          'success': true,
          'data': {
            'changes': [
              {
                'id': '550e8400-e29b-41d4-a716-446655440000',
                'table': 'clients',
                'org_id': '00000000-0000-0000-0000-000000000001',
                'created_at': '2026-11-30T04:00:00Z',
                'updated_at': '2026-11-30T05:01:00Z',
                'sync_status': 'SYNCED',
                'is_deleted': 0,
                'payload': {'name': 'वसिष्ठ जातक', 'dob': '1992-03-10'},
              }
            ],
            'serverTime': '2026-11-30T05:01:00.000000Z',
          },
        }));
      }
      await req.response.close();
    });

    final baseUrl = 'http://127.0.0.1:${server.port}';
    final login = await HttpSyncTransport.loginWithPassword(
      baseUrl: baseUrl,
      email: 'jyotish@nasven.com',
      password: 'secret',
    );
    expect(login.orgId, '00000000-0000-0000-0000-000000000001');
    expect(login.accessToken, 'jwt-demo-token');

    final transport = HttpSyncTransport(
      baseUrl: baseUrl,
      accessToken: login.accessToken,
      deviceId: 'dev-9',
    );
    final pushRes = await transport.push(
      orgId: login.orgId,
      changes: [
        const SyncEnvelope(
          id: '550e8400-e29b-41d4-a716-446655440000',
          table: 'clients',
          orgId: '00000000-0000-0000-0000-000000000001',
          createdAt: '2026-11-30T04:00:00Z',
          updatedAt: '2026-11-30T04:59:00Z',
          payload: {'name': 'वसिष्ठ जातक'},
        ),
      ],
    );
    expect(pushRes.accepted, ['550e8400-e29b-41d4-a716-446655440000']);
    expect(pushRes.serverTime, '2026-11-30T05:00:00.000000Z');

    final pullRes = await transport.pull(orgId: login.orgId, since: pushRes.serverTime);
    expect(pullRes.changes.length, 1);
    final row = remoteToClientRow(pullRes.changes.first);
    expect(row['name'], 'वसिष्ठ जातक');
    expect(row['is_archived'], 0);
  });

  test('remoteToConsultationRow marks deleted tombstones cancelled', () {
    const env = SyncEnvelope(
      id: '550e8400-e29b-41d4-a716-446655440009',
      table: 'consultations',
      orgId: 'org-1',
      createdAt: '2026-11-30T04:00:00Z',
      updatedAt: '2026-11-30T05:00:00Z',
      isDeleted: true,
      payload: {'fee_paise': 110000, 'held_on': '2026-11-30'},
    );
    final row = remoteToConsultationRow(env, 42);
    expect(row['client_id'], 42);
    expect(row['status'], 'cancelled');
    expect(row['fee_paise'], 110000);
  });
}
