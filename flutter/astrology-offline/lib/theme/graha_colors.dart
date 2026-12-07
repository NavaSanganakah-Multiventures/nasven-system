// Graha colours — the traditional colour of each planet, as chip inks.
//
// "नक्षत्र-रात" chart art (phase 2): every graha abbreviation in the kundli
// is drawn in its own colour, the way printed panchangs have coded them for
// a century — सूर्य orange, मंगल red, गुरु gold, शनि deep indigo-blue.
// Light-mode inks are deepened for contrast on the paper-white chart;
// dark-mode inks are the same hues lifted for the night ground. Lagna
// shares गुरु's gold but is drawn with a stronger chip fill, so it reads
// as the chart's anchor rather than one planet among nine.

import 'package:flutter/material.dart';

import 'design_tokens.dart';

class GrahaColors {
  const GrahaColors._();

  /// Planet keys as used by ChartPayload / `planetHindiAbbr`.
  static const List<String> keys = <String>[
    'sun', 'moon', 'mars', 'mercury', 'jupiter',
    'venus', 'saturn', 'rahu', 'ketu', 'lagna',
  ];

  static const Map<String, Color> _light = <String, Color>{
    'sun': Color(0xFFC25E10),
    'moon': Color(0xFF4A7CA5),
    'mars': Color(0xFFB3372B),
    'mercury': Color(0xFF1F7A43),
    'jupiter': Color(0xFF9A6B12),
    'venus': Color(0xFFB04A7A),
    'saturn': Color(0xFF3E4A6B),
    'rahu': Color(0xFF6C4A8A),
    'ketu': Color(0xFF7A5A33),
    'lagna': Color(0xFF9A6B12),
  };

  static const Map<String, Color> _dark = <String, Color>{
    'sun': Color(0xFFF2994A),
    'moon': Color(0xFF9CC3E5),
    'mars': Color(0xFFFF7A66),
    'mercury': Color(0xFF5FCB85),
    'jupiter': Color(0xFFE3B341),
    'venus': Color(0xFFEE9BC4),
    'saturn': Color(0xFF93A5CC),
    'rahu': Color(0xFFB79CE0),
    'ketu': Color(0xFFC8A165),
    'lagna': Color(0xFFE3B341),
  };

  /// Ink colour for [key]; unknown keys fall back to [fallback].
  static Color forGraha(String key, {required bool dark, required Color fallback}) {
    final Color? c = (dark ? _dark : _light)[key];
    return c ?? fallback;
  }

  /// Gold accent for borders/markers in the current brightness.
  static Color accent({required bool dark}) =>
      dark ? const Color(0xFFE3B341) : const Color(0xFF9A6B12);
}

/// Draws one house's grahas as a centred row of colour chips (wrapping to a
/// second row in narrow corner houses). Each chip is a tinted rounded rect
/// with the graha's initial in its own colour; lagna's fill is stronger so
/// the chart's anchor reads first.
void paintGrahaChips(
  Canvas canvas, {
  required List<String> planets,
  required Map<String, String> abbreviations,
  required Offset center,
  required double maxWidth,
  required bool dark,
  required Color fallback,
}) {
  const double gap = 3;
  const double padX = 4;
  const double chipH = 15;
  const double rowGap = 3;

  final List<TextPainter> painters = <TextPainter>[];
  final List<double> widths = <double>[];
  for (final String p in planets) {
    final TextPainter tp = TextPainter(
      text: TextSpan(
        text: abbreviations[p] ?? p,
        style: TextStyle(
          fontFamily: AppType.bodyFamily,
          fontSize: 11,
          fontWeight: FontWeight.w700,
          color: GrahaColors.forGraha(p, dark: dark, fallback: fallback),
        ),
      ),
      textDirection: TextDirection.ltr,
    )..layout();
    painters.add(tp);
    widths.add(tp.width + padX * 2);
  }
  if (painters.isEmpty) return;

  // Split into rows that fit: one row normally, two in corner houses.
  final List<List<int>> rows = <List<int>>[<int>[]];
  double rowWidth = 0;
  for (int i = 0; i < painters.length; i++) {
    final double need = widths[i] + (rows.last.isEmpty ? 0 : gap);
    if (rows.last.isNotEmpty && rowWidth + need > maxWidth) {
      rows.add(<int>[]);
      rowWidth = 0;
    }
    rows.last.add(i);
    rowWidth += widths[i] + (rows.last.length > 1 ? gap : 0);
  }

  final double totalH = rows.length * chipH + (rows.length - 1) * rowGap;
  double y = center.dy - totalH / 2;
  for (final List<int> row in rows) {
    double rowTotal = 0;
    for (final int i in row) {
      rowTotal += widths[i] + gap;
    }
    double x = center.dx - (rowTotal - gap) / 2;
    for (final int i in row) {
      final String key = planets[i];
      final Color ink = GrahaColors.forGraha(key, dark: dark, fallback: fallback);
      final Rect chip = Rect.fromLTWH(x, y, widths[i], chipH);
      final Paint fill = Paint()
        ..color = ink.withValues(alpha: key == 'lagna' ? 0.32 : (dark ? 0.22 : 0.15));
      canvas.drawRRect(
        RRect.fromRectAndRadius(chip, const Radius.circular(6)),
        fill,
      );
      painters[i].paint(canvas, Offset(x + padX, y + (chipH - painters[i].height) / 2));
      x += widths[i] + gap;
    }
    y += chipH + rowGap;
  }
}
