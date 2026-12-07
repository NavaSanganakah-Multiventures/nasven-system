// Graha colour chips (phase 2 chart art): every graha + lagna has an ink in
// both brightnesses, the hues are distinct, and the light/dark pair differs.

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:nasven_astrology_offline/theme/graha_colors.dart';

void main() {
  test('every graha and lagna has a colour in both modes', () {
    for (final String key in GrahaColors.keys) {
      expect(
        GrahaColors.forGraha(key, dark: false, fallback: Colors.black),
        isNot(Colors.black),
        reason: 'missing light ink for $key',
      );
      expect(
        GrahaColors.forGraha(key, dark: true, fallback: Colors.black),
        isNot(Colors.black),
        reason: 'missing dark ink for $key',
      );
    }
  });

  test('nine planets are nine different hues (lagna shares guru gold)', () {
    final Set<Color> light = GrahaColors.keys
        .where((k) => k != 'lagna')
        .map((k) => GrahaColors.forGraha(k, dark: false, fallback: Colors.black))
        .toSet();
    expect(light, hasLength(9));
    final Set<Color> dark = GrahaColors.keys
        .where((k) => k != 'lagna')
        .map((k) => GrahaColors.forGraha(k, dark: true, fallback: Colors.black))
        .toSet();
    expect(dark, hasLength(9));
  });

  test('light and dark inks differ per graha', () {
    for (final String key in GrahaColors.keys) {
      expect(
        GrahaColors.forGraha(key, dark: false, fallback: Colors.black),
        isNot(GrahaColors.forGraha(key, dark: true, fallback: Colors.black)),
        reason: '$key inks must adapt to brightness',
      );
    }
  });

  test('unknown graha falls back instead of crashing the chart', () {
    const Color fallback = Color(0xFF123456);
    expect(
      GrahaColors.forGraha('pluto', dark: false, fallback: fallback),
      fallback,
    );
  });

  test('accent gold differs by brightness', () {
    expect(
      GrahaColors.accent(dark: false),
      isNot(GrahaColors.accent(dark: true)),
    );
  });
}
