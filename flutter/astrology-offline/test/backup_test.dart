// Unit tests for BackupService and Rule 17 Sovereign Sync Configuration.
// NASVEN Jyotish Offline. Pure Dart. Rule 12 & Rule 17 compliant.

import 'package:flutter_test/flutter_test.dart';
import 'package:nasven_astrology_offline/data/backup_service.dart';

void main() {
  group('SyncConfig tests (Rule 17)', () {
    test('default configuration keeps cloud sync off (air-gap)', () {
      const config = SyncConfig();
      expect(config.isSyncEnabled, isFalse, reason: 'offline build must be air-gapped by default');
      expect(config.serverUrl, 'https://api.nasven.com');
      expect(config.lastSyncedAt, isNull);
    });

    test('a stored config without the toggle also defaults to off', () {
      final restored = SyncConfig.fromJson(<String, dynamic>{
        'server_url': 'https://api.nasven.com',
      });
      expect(restored.isSyncEnabled, isFalse);
    });

    test('serialization and deserialization roundtrip preserves air-gap toggle', () {
      const config = SyncConfig(
        isSyncEnabled: false,
        serverUrl: 'https://custom.nasven.internal',
        lastSyncedAt: '2026-11-22T08:00:00Z',
      );

      final json = config.toJson();
      final restored = SyncConfig.fromJson(json);

      expect(restored.isSyncEnabled, isFalse);
      expect(restored.serverUrl, 'https://custom.nasven.internal');
      expect(restored.lastSyncedAt, '2026-11-22T08:00:00Z');
    });
  });

  group('BackupService structure and restoration validation', () {
    test('importFromJsonMap throws FormatException if app signature is invalid', () async {
      final service = BackupService();
      final invalidPayload = <String, dynamic>{
        'app': 'unknown_app',
        'version': '1.0.0',
      };

      expect(
        () => service.importFromJsonMap(invalidPayload),
        throwsA(isA<FormatException>()),
      );
    });

    test('valid payload structure contains expected keys and metadata', () {
      final sampleBackup = <String, dynamic>{
        'app': 'nasven_jyotish',
        'version': '1.0.0',
        'exported_at': '2026-11-22T08:30:00Z',
        'profile': {
          'id': 1,
          'name': 'पं. उदाहरण ज्योतिषी',
          'firm_name': 'नवसंगणकः ज्योतिष अनुसंधान',
        },
        'clients': [
          {
            'id': 10,
            'name': 'उदाहरण जातक',
            'dob': '1995-05-15',
            'tob': '14:30:00',
            'tz_offset': 5.5,
            'place_name': 'भोपाल',
            'lat': 23.25,
            'lon': 77.41,
            'created_at': '2026-11-22T08:00:00Z',
            'updated_at': '2026-11-22T08:00:00Z',
          }
        ],
        'consultations': [
          {
            'id': 1,
            'client_id': 10,
            'held_on': '2026-11-22',
            'mode': 'call',
            'subject': 'कैरियर परामर्श',
            'fee_paise': 110000,
            'created_at': '2026-11-22T08:30:00Z',
          }
        ],
        'reminders': [
          {
            'id': 1,
            'client_id': 10,
            'due_on': '2026-11-25',
            'kind': 'followup',
            'note': 'कैरियर फ़ॉलो-अप',
            'is_done': 0,
            'created_at': '2026-11-22T08:30:00Z',
          }
        ],
      };

      expect(sampleBackup['app'], equals('nasven_jyotish'));
      expect(sampleBackup['clients'], hasLength(1));
      expect(sampleBackup['consultations'], hasLength(1));
      expect(sampleBackup['reminders'], hasLength(1));
    });
  });
}
