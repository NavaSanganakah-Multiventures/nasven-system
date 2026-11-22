// The file name a report is shared under — it ends up on a WhatsApp message,
// so it must be safe on a file system and still readable in Devanagari.

import 'package:flutter_test/flutter_test.dart';
import 'package:nasven_astrology_offline/report/report_file_name.dart';

void main() {
  final on = DateTime(2026, 11, 22);

  group('ReportFileName.build', () {
    test('builds a dated, prefixed name', () {
      expect(
        ReportFileName.build(clientName: 'Test Jataka', on: on),
        'NASVEN_Kundali_Test_Jataka_20261122',
      );
    });

    test('keeps Devanagari instead of reducing the name to a placeholder', () {
      final name = ReportFileName.build(clientName: 'राम शर्मा', on: on);
      expect(name, contains('राम'));
      expect(name, contains('शर्मा'));
      expect(name, isNot(contains('_Jataka_')));
    });

    test('strips characters a file system or a chat app would mangle', () {
      final name = ReportFileName.build(clientName: 'a/b:c*?"<>|d', on: on);
      expect(name, isNot(contains('/')));
      expect(name, isNot(contains(':')));
      expect(name, isNot(contains('*')));
      expect(name, isNot(contains('?')));
      expect(name, isNot(contains('"')));
      expect(name, isNot(contains('|')));
    });

    test('collapses whitespace and trims the ends', () {
      expect(
        ReportFileName.build(clientName: '  Test   Jataka  ', on: on),
        'NASVEN_Kundali_Test_Jataka_20261122',
      );
    });

    test('an empty or symbol-only name falls back to a safe base', () {
      expect(
        ReportFileName.build(clientName: '   ', on: on),
        'NASVEN_Kundali_Jataka_20261122',
      );
      expect(
        ReportFileName.build(clientName: '///', on: on),
        'NASVEN_Kundali_Jataka_20261122',
      );
    });

    test('single-digit month and day are zero padded', () {
      expect(
        ReportFileName.build(clientName: 'A', on: DateTime(2026, 1, 5)),
        'NASVEN_Kundali_A_20260105',
      );
    });
  });
}
