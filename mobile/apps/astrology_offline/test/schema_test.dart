// Guards the two things a future edit can quietly break:
// the set of tables, and the rule that money is stored as integer paise.

import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:nasven_astrology_offline/data/sql_splitter.dart';

void main() {
  late String schema;

  setUpAll(() {
    schema = File('lib/data/schema.sql').readAsStringSync();
  });

  test('every statement survives the splitter, comments and all', () {
    // Regression guard: splitting first and then dropping chunks that start
    // with `--` silently lost astrologer_profile and charts.
    final statements = splitSqlStatements(schema);
    final created = statements
        .where((s) => s.toUpperCase().contains('CREATE TABLE'))
        .map(
          (s) =>
              s.split('CREATE TABLE')[1].split('(').first.trim().toLowerCase(),
        )
        .toList();

    expect(created.length, 6, reason: 'six tables, got: $created');
    expect(created, containsAll(<String>['astrologer_profile', 'charts']));
  });

  test('schema declares every v1 table', () {
    final tables = RegExp(
      r'CREATE TABLE\s+(\w+)',
      caseSensitive: false,
    ).allMatches(schema).map((m) => m.group(1)!.toLowerCase()).toSet();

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
      expect(
        schema.contains(column),
        isTrue,
        reason: 'missing column: $column',
      );
    }
  });

  test('a fractional fee cannot be stored', () {
    // SQLite INTEGER affinity stores 125.5 as REAL, so a plain >= 0 check is
    // not enough; the column guards typeof() as well.
    expect(
      schema.contains("typeof(fee_paise) = 'integer'"),
      isTrue,
      reason: 'fee_paise must reject REAL values, not only negatives',
    );
  });

  test('money is integer paise, never a float', () {
    expect(schema.contains('fee_paise    INTEGER'), isTrue);
    expect(
      RegExp(
        r'fee\w*\s+(REAL|FLOAT|DOUBLE)',
        caseSensitive: false,
      ).hasMatch(schema),
      isFalse,
    );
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
