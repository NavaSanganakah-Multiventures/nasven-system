// Guards release metadata consistency between pubspec.yaml, AppInfo, and
// Google Play release notes (Rule 21 + versionName/versionCode bump discipline).

import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:nasven_astrology_offline/app_info.dart';

const List<String> _bannedReleaseWords = <String>[
  'धारण',
  'जप',
  'मंत्र',
  'दान',
  'पूजा',
  'ताबीज़',
  'गारंटी',
  'भविष्यवाणी',
  '100%',
  'निश्चित फल',
  'उपाय',
  'लाभ होगा',
  'अनिष्ट',
];

final RegExp _emojiPattern = RegExp(
  r'[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]',
  unicode: true,
);

void _verifyWhatsNew(String path, {required bool expectDevanagari}) {
  final File file = File(path);
  expect(file.existsSync(), isTrue, reason: '$path must exist');

  final String raw = file.readAsStringSync();
  final String text = raw.trim();
  expect(text, isNotEmpty, reason: '$path must not be empty');
  // Google Play caps release notes at 500 UTF-16 code units and counts the
  // file's trailing newline. `text.runes.length` undercounted emoji (each is
  // a surrogate pair) and let a 501-unit note through to a failed upload.
  expect(
    raw.length,
    lessThanOrEqualTo(500),
    reason: '$path must stay <= 500 UTF-16 code units for Google Play',
  );
  expect(
    _emojiPattern.hasMatch(text),
    isTrue,
    reason: '$path must use emoji bullets (Rule 21)',
  );

  if (expectDevanagari) {
    expect(
      RegExp(r'[\u0900-\u097F]').hasMatch(text),
      isTrue,
      reason: '$path must contain Devanagari copy (Rule 21)',
    );
  }

  for (final String word in _bannedReleaseWords) {
    expect(
      text.contains(word),
      isFalse,
      reason: '$path must not contain banned term "$word"',
    );
  }
}

void main() {
  test('pubspec versionName and versionCode match AppInfo exactly', () {
    final String pubspec = File('pubspec.yaml').readAsStringSync();
    final RegExpMatch? match = RegExp(
      r'^version:\s*(\d+\.\d+\.\d+)\+(\d+)\s*$',
      multiLine: true,
    ).firstMatch(pubspec);

    if (match == null) {
      fail('pubspec.yaml must declare version: X.Y.Z+N');
    }
    final String? expectedName = match.group(1);
    final String? buildText = match.group(2);
    if (expectedName == null || buildText == null) {
      fail('pubspec.yaml version regex did not capture name and build');
    }
    final int expectedBuild = int.parse(buildText);

    expect(expectedBuild, greaterThan(0));
    expect(AppInfo.version, equals(expectedName));
    expect(AppInfo.build, equals(expectedBuild));
    expect(AppInfo.display, contains(expectedName));
    expect(AppInfo.display, contains('$expectedBuild'));
  });

  test('Google Play whatsnew release notes satisfy Rule 21 limits', () {
    _verifyWhatsNew(
      'distribution/whatsnew/whatsnew-hi-IN',
      expectDevanagari: true,
    );
    _verifyWhatsNew(
      'distribution/whatsnew/whatsnew-en-US',
      expectDevanagari: false,
    );
  });
}
