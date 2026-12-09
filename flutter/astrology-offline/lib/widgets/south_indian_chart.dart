// South Indian (fixed-rashi) Kundli Painter and Widget.
//
// Unlike the North Indian diamond, the twelve signs stay fixed in a 4×4 ring:
// मीन/मेष/वृष/मिथुन on top, कर्क/सिंह on the right, कन्या…धनु on the bottom and
// मकर/कुम्भ on the left, with the central 2×2 left open.

import 'package:flutter/material.dart';

import '../engine/chart_calculator.dart';
import '../theme/design_tokens.dart';
import '../theme/graha_colors.dart';
import 'north_indian_chart.dart';

/// Fixed sign cells for the South Indian ring: rashi → [column, row].
///
/// Signs never move in this tradition, so both the on-screen painter and the
/// printed SVG read their layout from this single table.
const Map<int, List<int>> southIndianSignCells = <int, List<int>>{
  12: <int>[0, 0], 1: <int>[1, 0], 2: <int>[2, 0], 3: <int>[3, 0],
  11: <int>[0, 1], 4: <int>[3, 1],
  10: <int>[0, 2], 5: <int>[3, 2],
  9: <int>[0, 3], 8: <int>[1, 3], 7: <int>[2, 3], 6: <int>[3, 3],
};

/// Returns the house occupying [rashi], or null when the chart omits it.
HouseDetail? southIndianHouseForRashi(ChartPayload chart, int rashi) {
  for (final HouseDetail house in chart.houses.values) {
    if (house.rashi == rashi) return house;
  }
  return null;
}

class SouthIndianChart extends StatelessWidget {
  const SouthIndianChart({
    super.key,
    required this.chart,
    this.size = 320,
    this.backgroundColor,
    this.lineColor,
    this.rashiColor,
    this.textColor,
    this.accentColor,
  });

  final ChartPayload chart;
  final double size;
  final Color? backgroundColor;
  final Color? lineColor;
  final Color? rashiColor;
  final Color? textColor;
  final Color? accentColor;

  @override
  Widget build(BuildContext context) {
    final bool isDark = Theme.of(context).brightness == Brightness.dark;
    final Color bg = backgroundColor ??
        (isDark ? const Color(0xFF17142A) : const Color(0xFFFFFFFF));
    final Color lines = lineColor ??
        (isDark ? const Color(0xFF6E62B8) : const Color(0xFFB9B2E0));
    final Color rashi = rashiColor ??
        (isDark ? const Color(0xFFF0B25E) : const Color(0xFF8A6A1F));
    final Color text = textColor ??
        (isDark ? const Color(0xFFECE9F7) : const Color(0xFF1B1A2B));
    final Color accent = accentColor ?? GrahaColors.accent(dark: isDark);

    return Center(
      child: Container(
        width: size,
        height: size,
        decoration: BoxDecoration(
          color: bg,
          border: Border.all(color: accent, width: 2),
          borderRadius: BorderRadius.circular(10),
          boxShadow: <BoxShadow>[
            BoxShadow(
              color: lines.withValues(alpha: isDark ? 55 / 255 : 30 / 255),
              blurRadius: 8,
              offset: const Offset(0, 2),
            ),
          ],
        ),
        child: CustomPaint(
          size: Size(size, size),
          painter: _SouthIndianChartPainter(
            chart: chart,
            lineColor: lines,
            rashiColor: rashi,
            textColor: text,
            accentColor: accent,
            dark: isDark,
          ),
        ),
      ),
    );
  }
}

class _SouthIndianChartPainter extends CustomPainter {
  _SouthIndianChartPainter({
    required this.chart,
    required this.lineColor,
    required this.rashiColor,
    required this.textColor,
    required this.accentColor,
    required this.dark,
  });

  final ChartPayload chart;
  final Color lineColor;
  final Color rashiColor;
  final Color textColor;
  final Color accentColor;
  final bool dark;

  @override
  void paint(Canvas canvas, Size size) {
    final double w = size.width;
    final double h = size.height;
    final double cw = w / 4;
    final double ch = h / 4;

    final Paint line = Paint()
      ..color = lineColor
      ..strokeWidth = 1.4
      ..style = PaintingStyle.stroke;

    // Ring separators: the central 2×2 stays open.
    canvas.drawLine(Offset(0, ch), Offset(w, ch), line);
    canvas.drawLine(Offset(0, 3 * ch), Offset(w, 3 * ch), line);
    canvas.drawLine(Offset(0, 2 * ch), Offset(cw, 2 * ch), line);
    canvas.drawLine(Offset(3 * cw, 2 * ch), Offset(w, 2 * ch), line);
    for (int i = 1; i < 4; i++) {
      canvas.drawLine(Offset(i * cw, 0), Offset(i * cw, ch), line);
      canvas.drawLine(Offset(i * cw, 3 * ch), Offset(i * cw, h), line);
    }

    for (final MapEntry<int, List<int>> cell in southIndianSignCells.entries) {
      final int rashi = cell.key;
      final int col = cell.value[0];
      final int row = cell.value[1];
      final double left = col * cw;
      final double top = row * ch;
      final Offset center = Offset(left + cw / 2, top + ch / 2);
      final HouseDetail? detail = southIndianHouseForRashi(chart, rashi);

      _drawText(
        canvas: canvas,
        text: '$rashi',
        position: Offset(left + 13, top + 12),
        fontSize: 9,
        fontWeight: FontWeight.bold,
        color: rashiColor,
      );

      if (detail != null && detail.planets.isNotEmpty) {
        paintGrahaChips(
          canvas,
          planets: detail.planets,
          abbreviations: planetHindiAbbr,
          center: Offset(center.dx, center.dy + 4),
          maxWidth: cw * 0.82,
          dark: dark,
          fallback: textColor,
        );
      }

      if (rashi == chart.lagnaRashi) {
        // Classic slash in the lagna sign's top-left corner.
        final Paint marker = Paint()
          ..color = accentColor
          ..strokeWidth = 2.2
          ..style = PaintingStyle.stroke;
        canvas.drawLine(
          Offset(left + 2, top + ch * 0.30),
          Offset(left + cw * 0.30, top + 2),
          marker,
        );
      }
    }
  }

  void _drawText({
    required Canvas canvas,
    required String text,
    required Offset position,
    required double fontSize,
    required FontWeight fontWeight,
    required Color color,
  }) {
    final TextPainter tp = TextPainter(
      text: TextSpan(
        text: text,
        style: TextStyle(
          color: color,
          fontSize: fontSize,
          fontWeight: fontWeight,
          fontFamily: AppType.bodyFamily,
          fontFeatures: AppType.tabular,
        ),
      ),
      textDirection: TextDirection.ltr,
    )..layout();

    tp.paint(
      canvas,
      Offset(position.dx - tp.width / 2, position.dy - tp.height / 2),
    );
  }

  @override
  bool shouldRepaint(covariant _SouthIndianChartPainter oldDelegate) {
    if (oldDelegate.lineColor != lineColor ||
        oldDelegate.rashiColor != rashiColor ||
        oldDelegate.textColor != textColor ||
        oldDelegate.accentColor != accentColor) {
      return true;
    }
    if (oldDelegate.chart.lagnaRashi != chart.lagnaRashi) return true;
    if (oldDelegate.chart.chartType != chart.chartType) return true;
    for (int i = 1; i <= 12; i++) {
      final HouseDetail? oldH = oldDelegate.chart.houses[i];
      final HouseDetail? newH = chart.houses[i];
      if (oldH?.rashi != newH?.rashi) return true;
      // Order-insensitive content check: comparing sets by identity with `!=`
      // would always be true, so compare sizes and membership instead.
      final Set<String> oldPlanets = oldH?.planets.toSet() ?? const <String>{};
      final Set<String> newPlanets = newH?.planets.toSet() ?? const <String>{};
      if (oldPlanets.length != newPlanets.length ||
          !oldPlanets.containsAll(newPlanets)) {
        return true;
      }
    }
    return false;
  }
}
