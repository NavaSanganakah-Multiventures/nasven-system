// Guards the things a future edit can quietly break:
// the set of tables, and that the removed CRM tables stay removed.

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

    expect(created.length, 4, reason: 'four tables, got: $created');
    expect(created, containsAll(<String>['astrologer_profile', 'charts']));
  });

  test('schema declares every table', () {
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

  test('the CRM tables stay removed', () {
    // CRM (consultations + reminders) moved to its own app in v0.11;
    // schema v3 must not quietly grow them back.
    for (final crm in <String>['consultations', 'reminders']) {
      expect(
        schema.toLowerCase().contains('create table $crm'),
        isFalse,
        reason: '$crm must stay out of the chart app',
      );
    }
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
