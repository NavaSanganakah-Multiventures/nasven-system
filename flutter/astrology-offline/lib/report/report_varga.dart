// Varga (divisional) positions for the printed report.
//
// The screen can switch between all 16 vargas; the report carries the four a
// practising astrologer checks most often: D7 (children), D9 (spouse/dharma),
// D10 (career) and D30 (misfortunes). Kept out of `report_generator.dart` so
// that file does not grow and the rule stays testable on its own.

import 'dart:convert';

import '../engine/chart_calculator.dart';
import '../engine/varga.dart';

/// HTML for the varga table: one row per graha, one column per varga.
String buildVargaSection(ChartPayload chart) {
  const List<int> divisions = <int>[7, 9, 10, 30];
  final Map<int, ChartPayload> charts = <int, ChartPayload>{
    for (final int d in divisions) d: VargaEngine.buildChart(chart, d),
  };
  final StringBuffer out = StringBuffer();
  out.writeln('<div class="sec-title">वर्ग स्थिति — सप्तांश (D7), नवांश (D9), '
      'दशांश (D10), त्रिंशांश (D30)</div>');
  out.writeln('<table><thead><tr><th>ग्रह</th>'
      '${divisions.map((int d) => '<th>D$d</th>').join()}</tr></thead><tbody>');
  for (final String id in <String>[
    'sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn', 'rahu', 'ketu',
  ]) {
    final String name = chart.planets[id]?.nameHindi ?? id;
    out.write('<tr><td>${_e(name)}</td>');
    for (final int d in divisions) {
      out.write('<td>${_e(charts[d]!.planets[id]?.rashiName ?? '—')}</td>');
    }
    out.writeln('</tr>');
  }
  out.writeln('</tbody></table>');
  return out.toString();
}

String _e(Object? value) =>
    const HtmlEscape(HtmlEscapeMode.element).convert('${value ?? ''}');
