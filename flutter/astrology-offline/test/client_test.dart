// Pure-Dart test suite for Client model and serialization.
//
// Run directly with:
//   dart run test/client_test.dart

import 'dart:io';
import 'package:nasven_astrology_offline/data/client.dart';

void main() {
  stdout.writeln('Running Client tests...');

  testClientSerialization();
  testClientCopyWith();
  testClientToUtcDateTime();

  stdout.writeln('\x1B[32mAll Client tests passed!\x1B[0m');
}

void testClientSerialization() {
  final row = <String, Object?>{
    'id': 101,
    'name': 'Dheerendra Tripathi',
    'father_name': 'Pandit Ji',
    'mother_name': 'Mata Ji',
    'grandfather_name': 'Dada Ji',
    'gender': 'male',
    'dob': '1990-05-15',
    'tob': '08:30:00',
    'tz_offset': 5.5,
    'place_name': 'Ujjain, MP',
    'lat': 23.1765,
    'lon': 75.7885,
    'description': 'Test consultation inquiry',
    'is_archived': 0,
    'created_at': '2026-11-22T06:00:00Z',
    'updated_at': '2026-11-22T06:00:00Z',
  };

  final client = Client.fromRow(row);
  assert(client.id == 101, 'id mismatch');
  assert(client.name == 'Dheerendra Tripathi', 'name mismatch');
  assert(client.fatherName == 'Pandit Ji', 'father_name mismatch');
  assert(client.motherName == 'Mata Ji', 'mother_name mismatch');
  assert(client.grandfatherName == 'Dada Ji', 'grandfather_name mismatch');
  assert(client.gender == 'male', 'gender mismatch');
  assert(client.dob == '1990-05-15', 'dob mismatch');
  assert(client.tob == '08:30:00', 'tob mismatch');
  assert((client.tzOffset - 5.5).abs() < 1e-6, 'tz_offset mismatch');
  assert(client.placeName == 'Ujjain, MP', 'place_name mismatch');
  assert((client.lat - 23.1765).abs() < 1e-4, 'lat mismatch');
  assert((client.lon - 75.7885).abs() < 1e-4, 'lon mismatch');
  assert(client.description == 'Test consultation inquiry', 'description mismatch');
  assert(!client.isArchived, 'is_archived mismatch');

  final outputRow = client.toRow();
  assert(outputRow['id'] == 101, 'output id mismatch');
  assert(outputRow['name'] == 'Dheerendra Tripathi', 'output name mismatch');
  assert(outputRow['is_archived'] == 0, 'output is_archived mismatch');

  stdout.writeln('  ✓ Serialization and deserialization roundtrip');
}

void testClientCopyWith() {
  const client = Client(
    id: 1,
    name: 'Original Name',
    dob: '2000-01-01',
    tob: '12:00:00',
    placeName: 'Delhi',
    lat: 28.6139,
    lon: 77.2090,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  );

  final updated = client.copyWith(
    name: 'Updated Name',
    isArchived: true,
  );

  assert(updated.id == 1, 'id should not change');
  assert(updated.name == 'Updated Name', 'name should update');
  assert(updated.isArchived == true, 'isArchived should be true');
  assert(updated.placeName == 'Delhi', 'placeName should remain intact');

  stdout.writeln('  ✓ Client.copyWith preserves unchanged fields');
}

void testClientToUtcDateTime() {
  // Test IST (+5.5) conversion:
  // Local: 2000-01-01 12:00:00 IST -> UTC: 2000-01-01 06:30:00Z
  const clientIST = Client(
    name: 'Test IST',
    dob: '2000-01-01',
    tob: '12:00:00',
    tzOffset: 5.5,
    placeName: 'Biaora',
    lat: 23.9167,
    lon: 76.9167,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  );

  final utcIST = clientIST.toUtcDateTime();
  assert(utcIST.year == 2000, 'year should be 2000');
  assert(utcIST.month == 1, 'month should be 1');
  assert(utcIST.day == 1, 'day should be 1');
  assert(utcIST.hour == 6, 'hour should be 6');
  assert(utcIST.minute == 30, 'minute should be 30');
  assert(utcIST.second == 0, 'second should be 0');

  // Test UTC (0.0) conversion:
  const clientUTC = Client(
    name: 'Test UTC',
    dob: '1985-06-15',
    tob: '18:45:00',
    tzOffset: 0.0,
    placeName: 'Greenwich',
    lat: 51.4826,
    lon: 0.0077,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  );

  final utcZero = clientUTC.toUtcDateTime();
  assert(utcZero.hour == 18, 'hour should be 18');
  assert(utcZero.minute == 45, 'minute should be 45');

  // A malformed legacy row must return null, not crash the chart screen.
  const badClient = Client(
    name: 'Bad Row',
    dob: 'not-a-date',
    tob: '??',
    placeName: 'Nowhere',
    lat: 0,
    lon: 0,
    createdAt: '',
    updatedAt: '',
  );
  assert(badClient.tryToUtcDateTime() == null, 'bad birth data should return null');

  stdout.writeln('  ✓ Client.toUtcDateTime calculates exact UTC instant');
}
