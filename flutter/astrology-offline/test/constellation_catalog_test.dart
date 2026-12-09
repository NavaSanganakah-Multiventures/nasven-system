// The constellation layer is data: every line endpoint and label star must be
// a real star in the catalogue, and the twelve rashi must all be drawn.

import 'package:flutter_test/flutter_test.dart';
import 'package:nasven_astrology_offline/engine/bright_stars.dart';
import 'package:nasven_astrology_offline/engine/constellations.dart';
import 'package:nasven_astrology_offline/engine/constellations_extended.dart';

void main() {
  final Set<String> starNames =
      brightStars.map((BrightStar star) => star.name).toSet();

  test('star catalogue has unique names and sane coordinates', () {
    expect(starNames, hasLength(brightStars.length));
    for (final BrightStar star in brightStars) {
      expect(star.ra, inInclusiveRange(0, 360), reason: star.name);
      expect(star.dec, inInclusiveRange(-90, 90), reason: star.name);
      expect(star.magnitude, lessThan(6), reason: star.name);
    }
  });

  test('every constellation line and label resolves to a catalogue star', () {
    expect(constellations, isNotEmpty);
    for (final Constellation c in constellations) {
      expect(c.lines, isNotEmpty, reason: c.name);
      expect(c.labelStars, isNotEmpty, reason: c.name);
      for (final List<String> pair in c.lines) {
        expect(pair, hasLength(2), reason: c.name);
        expect(pair[0], isNot(pair[1]), reason: '${c.name} self-line');
        expect(starNames, contains(pair[0]), reason: '${c.name}: ${pair[0]}');
        expect(starNames, contains(pair[1]), reason: '${c.name}: ${pair[1]}');
      }
      for (final String label in c.labelStars) {
        expect(starNames, contains(label), reason: '${c.name}: $label');
      }
    }
  });

  test('constellation names are unique and the union is complete', () {
    final Set<String> names =
        constellations.map((Constellation c) => c.name).toSet();
    expect(names, hasLength(constellations.length));
    expect(constellations.length, greaterThanOrEqualTo(25));
    expect(extendedConstellations, isNotEmpty);
    for (final Constellation c in extendedConstellations) {
      expect(constellations, contains(c), reason: c.name);
    }
  });

  test('all twelve rashi constellations are present', () {
    const List<String> rashi = <String>[
      'मेष',
      'वृषभ',
      'मिथुन',
      'कर्क',
      'सिंह',
      'कन्या',
      'तुला',
      'वृश्चिक',
      'धनु',
      'मकर',
      'कुम्भ',
      'मीन',
    ];
    for (final String name in rashi) {
      expect(
        constellations.any((Constellation c) => c.name.startsWith(name)),
        isTrue,
        reason: name,
      );
    }
  });
}
