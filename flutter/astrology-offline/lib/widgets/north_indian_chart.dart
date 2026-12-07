// North Indian Diamond Kundli Painter and Widget.
// NASVEN Jyotish Offline.

import 'package:flutter/material.dart';
import '../engine/chart_calculator.dart';
import '../theme/design_tokens.dart';
import '../theme/graha_colors.dart';

const Map<String, String> planetHindiAbbr = {
  'sun': 'सू',
  'moon': 'चं',
  'mars': 'मं',
  'mercury': 'बु',
  'jupiter': 'गु',
  'venus': 'शु',
  'saturn': 'श',
  'rahu': 'रा',
  'ketu': 'के',
  'lagna': 'ल',
};

class NorthIndianChart extends StatelessWidget {
  const NorthIndianChart({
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

  /// Gold double-rule border ("नक्षत्र-रात" chart art). Defaults to the
  /// brightness-aware gold from [GrahaColors.accent].
  final Color? accentColor;

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final bg = backgroundColor ?? (isDark ? const Color(0xFF17142A) : const Color(0xFFFFFFFF));
    final lines = lineColor ?? (isDark ? const Color(0xFF6E62B8) : const Color(0xFFB9B2E0));
    final rashi = rashiColor ?? (isDark ? const Color(0xFFF0B25E) : const Color(0xFF8A6A1F));
    final text = textColor ?? (isDark ? const Color(0xFFECE9F7) : const Color(0xFF1B1A2B));
    final accent = accentColor ?? GrahaColors.accent(dark: isDark);

    return Center(
      child: Container(
        width: size,
        height: size,
        decoration: BoxDecoration(
          color: bg,
          border: Border.all(color: accent, width: 2),
          borderRadius: BorderRadius.circular(10),
          boxShadow: [
            BoxShadow(
              color: lines.withAlpha(isDark ? 55 : 30),
              blurRadius: 8,
              offset: const Offset(0, 2),
            ),
          ],
        ),
        child: CustomPaint(
          size: Size(size, size),
          painter: _NorthIndianChartPainter(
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

class _NorthIndianChartPainter extends CustomPainter {
  _NorthIndianChartPainter({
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

  static const _houseCenters = [
    Offset(0.50, 0.22), // H1 (Top diamond)
    Offset(0.25, 0.10), // H2 (Top-left upper)
    Offset(0.12, 0.22), // H3 (Top-left lower)
    Offset(0.22, 0.50), // H4 (Left diamond)
    Offset(0.12, 0.78), // H5 (Bottom-left upper)
    Offset(0.25, 0.90), // H6 (Bottom-left lower)
    Offset(0.50, 0.78), // H7 (Bottom diamond)
    Offset(0.75, 0.90), // H8 (Bottom-right lower)
    Offset(0.88, 0.78), // H9 (Bottom-right upper)
    Offset(0.78, 0.50), // H10 (Right diamond)
    Offset(0.88, 0.22), // H11 (Top-right lower)
    Offset(0.75, 0.10), // H12 (Top-right upper)
  ];

  @override
  void paint(Canvas canvas, Size size) {
    final w = size.width;
    final h = size.height;

    final linePaint = Paint()
      ..color = lineColor
      ..strokeWidth = 1.5
      ..style = PaintingStyle.stroke;

    // Diagonals: (0,0)->(W,H) and (0,H)->(W,0)
    canvas.drawLine(Offset.zero, Offset(w, h), linePaint);
    canvas.drawLine(Offset(0, h), Offset(w, 0), linePaint);

    // Inner diamond: midpoints of 4 outer edges
    final path = Path()
      ..moveTo(w / 2, 0)
      ..lineTo(w, h / 2)
      ..lineTo(w / 2, h)
      ..lineTo(0, h / 2)
      ..close();
    canvas.drawPath(path, linePaint);

    // Gold inner rule: the double border that frames every printed kundli,
    // echoing the report's plate border at reading size.
    final Rect inset = Rect.fromLTWH(5, 5, w - 10, h - 10);
    canvas.drawRRect(
      RRect.fromRectAndRadius(inset, const Radius.circular(5)),
      Paint()
        ..color = accentColor
        ..style = PaintingStyle.stroke
        ..strokeWidth = 1.4,
    );

    // Draw house contents (rashi number + planet abbreviations)
    for (int i = 1; i <= 12; i++) {
      final detail = chart.houses[i];
      if (detail == null) continue;

      final centerRatio = _houseCenters[i - 1];
      final cx = w * centerRatio.dx;
      final cy = h * centerRatio.dy;

      // Draw Rashi Number
      _drawText(
        canvas: canvas,
        text: detail.rashi.toString(),
        position: Offset(cx, cy - 14),
        fontSize: 10,
        fontWeight: FontWeight.bold,
        color: rashiColor,
      );

      // Draw Planets in this house as graha-colour chips.
      if (detail.planets.isNotEmpty) {
        paintGrahaChips(
          canvas,
          planets: detail.planets,
          abbreviations: planetHindiAbbr,
          center: Offset(cx, cy + 6),
          maxWidth: w * 0.24,
          dark: dark,
          fallback: textColor,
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
    final tp = TextPainter(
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

    tp.paint(canvas, Offset(position.dx - (tp.width / 2), position.dy - (tp.height / 2)));
  }

  @override
  bool shouldRepaint(covariant _NorthIndianChartPainter oldDelegate) {
    if (oldDelegate.lineColor != lineColor ||
        oldDelegate.rashiColor != rashiColor ||
        oldDelegate.textColor != textColor) {
      return true;
    }
    if (oldDelegate.chart.lagnaRashi != chart.lagnaRashi) return true;
    if (oldDelegate.chart.chartType != chart.chartType) return true;
    for (int i = 1; i <= 12; i++) {
      final oldH = oldDelegate.chart.houses[i];
      final newH = chart.houses[i];
      if (oldH?.rashi != newH?.rashi) return true;
      if (oldH?.planets.length != newH?.planets.length) return true;
    }
    return false;
  }
}
