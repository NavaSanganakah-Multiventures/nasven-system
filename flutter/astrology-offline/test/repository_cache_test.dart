// Database-level regression tests for two trust bugs:
//   * a corrected birth field must invalidate the cached chart;
//   * restoring the same backup twice must not duplicate the ledger.

import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:nasven_astrology_offline/data/backup_service.dart';
import 'package:nasven_astrology_offline/data/chart_repository.dart';
import 'package:nasven_astrology_offline/data/client.dart';
import 'package:nasven_astrology_offline/data/client_repository.dart';
import 'package:nasven_astrology_offline/data/sql_splitter.dart';
import 'package:nasven_astrology_offline/engine/chart_calculator.dart';
import 'package:sqflite_common_ffi/sqflite_ffi.dart';

Future<Database> _openDb() async {
  final Database db = await databaseFactoryFfi.openDatabase(inMemoryDatabasePath);
  final String schema = File('lib/data/schema.sql').readAsStringSync();
  for (final String statement in splitSqlStatements(schema)) {
    await db.execute(statement);
  }
  return db;
}

Client _client({String dob = '1995-01-01'}) => Client(
  name: 'Test Jataka',
  dob: dob,
  tob: '12:00:00',
  tzOffset: 5.5,
  placeName: 'Ujjain',
  lat: 23.1765,
  lon: 75.7885,
  createdAt: '',
  updatedAt: '',
);

ChartPayload _chartFor(Client client) => ChartCalculator.computeChart(
  type: ChartType.d1,
  utcTime: client.toUtcDateTime(),
  latitude: client.lat,
  longitude: client.lon,
);

Future<int> _count(Database db, String table) async {
  final List<Map<String, Object?>> rows =
      await db.rawQuery('SELECT COUNT(*) AS c FROM $table');
  return (rows.first['c'] as num).toInt();
}

void main() {
  setUpAll(() {
    sqfliteFfiInit();
    databaseFactory = databaseFactoryFfi;
  });

  group('ChartRepository staleness', () {
    late Database db;
    late int clientId;

    setUp(() async {
      db = await _openDb();
      clientId = await ClientRepository(db).insertClient(_client());
    });

    tearDown(() async => db.close());

    test('a fresh chart is reused', () async {
      final ChartRepository repo = ChartRepository(db);
      final ChartPayload chart = _chartFor(_client());
      await repo.save(clientId: clientId, chart: chart);

      final ChartPayload? loaded =
          await repo.loadFresh(clientId: clientId, chartType: 'd1');
      expect(loaded, isNotNull);
      expect(loaded!.lagnaRashi, chart.lagnaRashi);
    });

    test('editing a birth field invalidates the cached chart', () async {
      final ClientRepository clients = ClientRepository(db);
      final ChartRepository repo = ChartRepository(db);
      final Client client = _client();
      await repo.save(clientId: clientId, chart: _chartFor(client));

      await clients.updateClient(client.copyWith(id: clientId, dob: '1996-02-02'));

      final ChartPayload? loaded =
          await repo.loadFresh(clientId: clientId, chartType: 'd1');
      expect(loaded, isNull, reason: 'a corrected birth date must recompute');
    });

    test('a row flagged stale is never served', () async {
      final ChartRepository repo = ChartRepository(db);
      await repo.save(clientId: clientId, chart: _chartFor(_client()));
      await db.update(
        'charts',
        <String, Object?>{'is_stale': 1},
        where: 'client_id = ?',
        whereArgs: <Object?>[clientId],
      );

      final ChartPayload? loaded =
          await repo.loadFresh(clientId: clientId, chartType: 'd1');
      expect(loaded, isNull);
    });
  });

  group('Backup restore idempotency', () {
    late Database db;

    setUp(() async => db = await _openDb());
    tearDown(() async => db.close());

    Map<String, dynamic> backup() => <String, dynamic>{
      'app': 'nasven_jyotish',
      'version': '1.0.0',
      'clients': <Map<String, Object?>>[
        <String, Object?>{
          'id': 10,
          'name': 'Test Jataka',
          'dob': '1995-01-01',
          'tob': '12:00:00',
          'tz_offset': 5.5,
          'place_name': 'Ujjain',
          'lat': 23.1765,
          'lon': 75.7885,
          'is_archived': 0,
          'created_at': '2026-11-22T08:00:00Z',
          'updated_at': '2026-11-22T08:00:00Z',
        },
      ],
      'consultations': <Map<String, Object?>>[
        <String, Object?>{
          'id': 1,
          'client_id': 10,
          'held_on': '2026-11-22',
          'mode': 'call',
          'subject': 'Career',
          'notes': 'Follow up',
          'fee_paise': 110000,
          'follow_up_on': '2026-11-25',
          'status': 'done',
          'created_at': '2026-11-22T08:30:00Z',
        },
      ],
      'reminders': <Map<String, Object?>>[
        <String, Object?>{
          'id': 1,
          'client_id': 10,
          'due_on': '2026-11-25',
          'kind': 'followup',
          'note': 'Call again',
          'is_done': 0,
          'created_at': '2026-11-22T08:30:00Z',
        },
      ],
    };

    // The fixture still carries pre-v0.11 'consultations'/'reminders' keys
    // on purpose: an old backup must restore its clients and quietly drop
    // the CRM rows, never crash on tables that no longer exist.
    test('importing the same backup twice does not duplicate rows', () async {
      final BackupService service = BackupService(db);
      await service.importFromJsonMap(backup());
      final ImportResult second = await service.importFromJsonMap(backup());

      expect(second.clientsRestored, 1, reason: 'the existing client is updated');
      expect(await _count(db, 'clients'), 1);
    });
  });
}
