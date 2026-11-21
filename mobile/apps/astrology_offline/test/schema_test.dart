// Guards the two things a future edit can quietly break:
// the set of tables, and the rule that money is stored as integer paise.

import 'dart:io';

import 'package:flutter_test/flutter_test.dart';

void main() {
  late String schema;

  setUpAll(() {
    schema = File('lib/data/schema.sql').readAsStringSync();
  });

  test('schema declares every v1 table', () {
    final tables = RegExp(r'CREATE TABLE\s+(\w+)', caseSensitive: false)
        .allMatches(schema)
        .map((m) => m.group(1)!.toLowerCase())
        .toSet();

    expect(
      tables,
      containsAll(<String>[
        'astrologer_profile',
        'clients',
        'charts',
        'consultations',
        'reminders',
        'reports',
      ]),
    );
  });

  test('every client birth field is present', () {
    for (final column in <String>[
      'father_name',
      'mother_name',
      'grandfather_name',
      'dob',
      'tob',
      'tz_offset',
      'place_name',
      'lat',
      'lon',
      'description',
      'created_at',
      'updated_at',
    ]) {
      expect(schema.contains(column), isTrue, reason: 'missing column: $column');
    }
  });

  test('money is integer paise, never a float', () {
    expect(schema.contains('fee_paise    INTEGER'), isTrue);
    expect(RegExp(r'fee\w*\s+(REAL|FLOAT|DOUBLE)', caseSensitive: false)
        .hasMatch(schema), isFalse);
  });

  test('charts carry an engine version and a stale flag', () {
    expect(schema.contains('engine_version'), isTrue);
    expect(schema.contains('is_stale'), isTrue);
  });

  test('no network-looking column sneaks in', () {
    // A local-only app must never grow a sync field by accident.
    for (final forbidden in <String>['remote_id', 'server_id', 'synced_at']) {
      expect(schema.contains(forbidden), isFalse, reason: 'found $forbidden');
    }
  });
}
