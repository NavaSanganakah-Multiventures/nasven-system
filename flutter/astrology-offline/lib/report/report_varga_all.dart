// All sixteen divisional charts as one printable / shareable document.
//
// The main kundli report carries only D7/D9/D10/D30 (`report_varga.dart`) so
// it stays a readable length. A practising astrologer sometimes needs every
// varga on paper, so this builds a separate A4 document: one section per
// varga, each with the North Indian chart and its own graha table. Rules and
// SVG come from the existing VargaEngine / ReportGenerator — no new maths.

import 'dart:convert';

import 'package:flutter/services.dart';

import '../engine/chart_calculator.dart';
import '../engine/constants.dart';
import '../engine/varga.dart';
import 'report_generator.dart';

const List<String> _grahas = <String>[
  'sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn', 'rahu', 'ketu',
];

/// Bundled Devanagari faces as base64 @font-face, so the saved HTML keeps the
/// app's typography. The native print adapter strips these and re-injects the
/// APK assets; any asset failure degrades to system fonts.
Future<String> loadVargaFontCss() async {
  const List<(String, String, int)> faces = <(String, String, int)>[
    ('Rozha One', 'assets/fonts/RozhaOne-Regular.ttf', 400),
    ('Hind', 'assets/fonts/Hind-Regular.ttf', 400),
    ('Hind', 'assets/fonts/Hind-Medium.ttf', 500),
    ('Hind', 'assets/fonts/Hind-SemiBold.ttf', 600),
  ];
  final StringBuffer sb = StringBuffer();
  try {
    for (final (String family, String path, int weight) in faces) {
      final ByteData bytes = await rootBundle.load(path);
      sb.writeln("@font-face{font-family:'$family';"
          'src:url(data:font/ttf;base64,${base64Encode(bytes.buffer.asUint8List())})'
          " format('truetype');font-weight:$weight;font-style:normal;}");
    }
  } catch (_) {
    return '';
  }
  return sb.toString();
}

/// A4 document with every varga from D1 to D60.
String buildAllVargaReportHtml({
  required ChartPayload d1,
  required String clientName,
  String fontFaceCss = '',
}) {
  final StringBuffer out = StringBuffer();
  out.writeln('''<!DOCTYPE html>
<html lang="hi">
<head>
<meta charset="utf-8">
<title>${_e(clientName)} — षोडशवर्ग कुण्डली</title>
<style>
$fontFaceCss
  @page { size: A4 portrait; margin: 12mm 10mm; }
  * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  body { font-family: "Hind", "Noto Sans Devanagari", sans-serif; font-size: 10pt; color: #1B1A2B; margin: 0; background: #fff; }
  .sheet { width: 100%; max-width: 210mm; margin: 0 auto; }
  .head { border: 1.5pt solid #9A6B12; border-radius: 6px; padding: 4mm 6mm; text-align: center; background: #fffdf9; margin-bottom: 4mm; }
  .head .om { font-size: 10pt; color: #9A6B12; font-weight: bold; }
  .head .name { font-family: "Rozha One", "Noto Serif Devanagari", serif; font-size: 15pt; font-weight: 800; color: #4B3F9E; }
  .head .meta { font-size: 8.5pt; color: #5E5B75; margin-top: 1mm; }
  .varga { break-inside: avoid; page-break-inside: avoid; border: 0.8pt solid #E2DEF0; border-radius: 5px; padding: 3mm; margin-bottom: 4mm; background: #fffdf9; }
  .varga h2 { font-family: "Rozha One", "Noto Serif Devanagari", serif; font-size: 12pt; color: #4B3F9E; margin: 0 0 1mm; }
  .varga .rule { font-size: 8pt; color: #5E5B75; margin-bottom: 2mm; }
  .row { display: flex; gap: 4mm; align-items: flex-start; }
  .chart { flex: 0 0 72mm; }
  .col { flex: 1; min-width: 0; }
  .chart svg { width: 72mm; height: 72mm; }
  table { width: 100%; border-collapse: collapse; font-size: 8pt; }
  th, td { border: 0.5pt solid #CFC9E4; padding: 1mm 1.4mm; text-align: left; }
  th { background: #EFEBF9; color: #4B3F9E; font-weight: 700; }
  td.num { text-align: right; }
  .foot { margin-top: 4mm; border-top: 1pt solid #9A6B12; padding-top: 2mm; font-size: 7.5pt; color: #5E5B75; }
</style>
</head>
<body>
<div class="sheet">
  <div class="head">
    <div class="om">॥ श्री गणेशाय नमः ॥ · ॥ शुभम् भवतु ॥</div>
    <div class="name">${_e(clientName)} — षोडशवर्ग कुण्डली</div>
    <div class="meta">D1 से D60 तक सोलह वर्ग · प्रत्येक की अपनी कुण्डली और ग्रह-स्थिति</div>
  </div>''');

  for (final VargaInfo v in vargaList) {
    final ChartPayload chart = VargaEngine.buildChart(d1, v.divisions);
    out.writeln('<div class="varga">');
    out.writeln('<h2>${_e(v.nameHindi)}</h2>');
    out.writeln('<div class="rule">राशि के 30° को '
        '${v.divisions == 1 ? 'एक भाग' : '${v.divisions} भागों'} में बाँटकर बनी कुण्डली</div>');
    out.writeln('<div class="row"><div class="chart">');
    out.write(ReportGenerator.buildNorthIndianSvg(chart, size: 300));
    out.writeln('</div><div class="col"><table>');
    out.writeln('<thead><tr><th>ग्रह</th><th>राशि</th><th class="num">अंश</th></tr></thead><tbody>');
    for (final String id in <String>['lagna', ..._grahas]) {
      final pos = chart.planets[id];
      if (pos == null) continue;
      out.writeln('<tr><td>${_e(pos.nameHindi)}</td>'
          '<td>${_e(pos.rashiName)}</td>'
          '<td class="num">${_e(pos.formattedDegree)}</td></tr>');
    }
    out.writeln('</tbody></table></div></div></div>');
  }

  out.writeln('<div class="foot">इंजन $engineVersion · NASVEN Jyotish Sovereign '
      'Offline Engine · गणना पूर्णतः ऑफ़लाइन</div>');
  out.writeln('</div></body></html>');
  return out.toString();
}

String _e(Object? value) =>
    const HtmlEscape(HtmlEscapeMode.element).convert('${value ?? ''}');
