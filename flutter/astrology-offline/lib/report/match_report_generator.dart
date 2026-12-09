// Ashtakoota Gun Milan A4 HTML Report Generator.
// NASVEN Jyotish Offline. Pure Dart. Rule 12 & Rule 17 compliant.

import 'dart:convert';

import '../data/app_database.dart';
import '../data/client.dart';
import '../engine/chart_calculator.dart';
import '../engine/constants.dart';
import '../engine/ephemeris.dart';
import '../engine/gun_milan.dart';
import 'report_generator.dart';

class MatchReportGenerator {
  const MatchReportGenerator._();

  static String _e(Object? value) =>
      const HtmlEscape(HtmlEscapeMode.element).convert('${value ?? ''}');

  static String _fmtScore(double v) =>
      v == v.roundToDouble() ? '${v.toInt()}' : v.toStringAsFixed(1);

  static String generateHtml({
    required Client boy,
    required Client girl,
    required ChartPayload boyChart,
    required ChartPayload girlChart,
    required GunMilanResult result,
    required AstrologerProfile? profile,
    String panchadha = '',
    String fontFaceCss = '',
  }) {
    final String profName = _e(profile?.name ?? 'ज्योतिषाचार्य');
    final String firmName =
        _e(profile?.firmName ?? 'वैदिक ज्योतिष परामर्श केंद्र');
    final String contact = _e(<String>[
      if (profile?.phone != null && profile!.phone!.isNotEmpty)
        'दूरभाष: ${profile.phone}',
      if (profile?.email != null && profile!.email!.isNotEmpty) profile.email!,
      if (profile?.address != null && profile!.address!.isNotEmpty)
        profile.address!,
    ].join(' · '));

    final String boySvg = ReportGenerator.buildNorthIndianSvg(boyChart, size: 220);
    final String girlSvg = ReportGenerator.buildNorthIndianSvg(girlChart, size: 220);
    final String kootaRows = _buildKootaRows(result, panchadha);

    return '''<!DOCTYPE html>
<html lang="hi">
<head>
<meta charset="utf-8">
<title>${_e(boy.name)} एवं ${_e(girl.name)} — गुण मिलान रिपोर्ट</title>
<style>
$fontFaceCss
  @page { size: A4 portrait; margin: 12mm 10mm; }
  * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  body { font-family: "Hind", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Noto Sans Devanagari", sans-serif; font-size: 10pt; color: #1B1A2B; margin: 0; background: #fff; }
  .sheet { width: 100%; max-width: 210mm; margin: 0 auto; }
  .head { border: 1.5pt solid #9A6B12; border-radius: 6px; padding: 4mm 6mm; text-align: center; background: #fffdf9; margin-bottom: 4mm; }
  .head .om { font-size: 10.5pt; color: #9A6B12; font-weight: bold; margin-bottom: 1mm; }
  .head .firm { font-family: "Rozha One", "Noto Serif Devanagari", Georgia, serif; font-size: 15pt; font-weight: 800; color: #4B3F9E; }
  .head .astro { font-size: 10.5pt; font-weight: 600; color: #3A3752; margin-top: 1mm; }
  .head .meta { font-size: 8.5pt; color: #5E5B75; margin-top: 1mm; }
  .score-box { background: #FBFAFE; border: 1pt solid #CFC9E4; border-radius: 6px; padding: 3.5mm 5mm; text-align: center; margin-bottom: 3.5mm; }
  .score-val { font-family: "Rozha One", Georgia, serif; font-size: 20pt; color: #4B3F9E; font-weight: 700; }
  .score-verdict { font-size: 10.5pt; font-weight: 600; color: #1B1A2B; margin-top: 1mm; }
  .sec-title { font-family: "Rozha One", "Noto Serif Devanagari", Georgia, serif; font-size: 11pt; font-weight: bold; color: #4B3F9E; border-bottom: 1pt solid #CFC9E4; padding-bottom: 1mm; margin: 3mm 0 2mm; }
  .grid-2 { display: flex; gap: 4mm; }
  .col-1 { flex: 1; }
  .info-box { background: #FBFAFE; border: 0.8pt solid #E2DEF0; border-radius: 4px; padding: 2.5mm 3.5mm; font-size: 8.5pt; }
  .info-row { display: flex; justify-content: space-between; padding: 0.8mm 0; border-bottom: 0.4pt dashed #E6E2F2; }
  .info-row:last-child { border-bottom: none; }
  .info-label { color: #5E5B75; font-weight: 500; }
  .info-val { font-weight: 600; color: #1B1A2B; }
  .chart-card { text-align: center; background: #fffdf9; border: 0.8pt solid #E2DEF0; border-radius: 4px; padding: 2.5mm; }
  table { width: 100%; border-collapse: collapse; font-size: 8.5pt; margin-top: 1.5mm; }
  th, td { border: 0.5pt solid #CFC9E4; padding: 1.4mm 2mm; text-align: left; }
  th { background: #EFEBF9; color: #4B3F9E; font-weight: 700; }
  td.num { text-align: right; font-weight: 600; white-space: nowrap; }
  .foot { margin-top: 6mm; border-top: 1pt solid #9A6B12; padding-top: 2.5mm; display: flex; justify-content: space-between; font-size: 8pt; color: #5E5B75; align-items: flex-end; }
  .sign-box { text-align: center; min-width: 45mm; border-top: 0.8pt dashed #9A6B12; padding-top: 1.5mm; margin-top: 6mm; }
  @media print {
    thead { display: table-header-group; }
    tr, .info-row, .head, .info-box, .score-box, .chart-card, .foot { break-inside: avoid; page-break-inside: avoid; }
    .sec-title { break-after: avoid; page-break-after: avoid; }
  }
</style>
</head>
<body>
<div class="sheet">
  <div class="head">
    <div class="om">॥ श्री गणेशाय नमः ॥ · ॥ शुभम् भवतु ॥</div>
    <div class="firm">$firmName</div>
    <div class="astro">$profName</div>
    ${contact.isNotEmpty ? '<div class="meta">$contact</div>' : ''}
  </div>

  <div class="score-box">
    <div class="score-val">${_fmtScore(result.total)} / ${_fmtScore(result.maxTotal)} गुण</div>
    <div class="score-verdict">${_e(result.verdict)}</div>
  </div>

  <div class="sec-title">वर एवं वधू विवरण तथा लग्न कुण्डलियाँ</div>
  <div class="grid-2">
    <div class="col-1">${_personBlock('वर', boy, boyChart, boySvg)}</div>
    <div class="col-1">${_personBlock('वधू', girl, girlChart, girlSvg)}</div>
  </div>

  <div class="sec-title">मंगल दोष विचार (लग्न, चन्द्र एवं शुक्र से)</div>
  <div class="info-box">
    <div class="info-row">
      <span class="info-label">वर मंगल दोष:</span>
      <span class="info-val">${result.mangalDoshaBoy ? 'हाँ' : 'नहीं'}${result.mangalBoyDetail.isEmpty ? '' : ' · ${_e(result.mangalBoyDetail)}'}</span>
    </div>
    <div class="info-row">
      <span class="info-label">वधू मंगल दोष:</span>
      <span class="info-val">${result.mangalDoshaGirl ? 'हाँ' : 'नहीं'}${result.mangalGirlDetail.isEmpty ? '' : ' · ${_e(result.mangalGirlDetail)}'}</span>
    </div>
  </div>

  <div class="sec-title">अष्टकूट गुण मिलान सारणी</div>
  <table>
    <thead>
      <tr><th>कूट</th><th>निर्णय एवं आधार</th><th style="text-align:right;">प्राप्तांक</th></tr>
    </thead>
    <tbody>$kootaRows</tbody>
  </table>

  <div class="foot">
    <div>
      <div>${_e(profile?.footerNote ?? '॥ सर्वे भवन्तु सुखिनः सर्वे सन्तु निरामयाः ॥')}</div>
      <div style="font-size: 7.5pt; color: #8B88A3; margin-top: 1mm;">इंजन $engineVersion · NASVEN Jyotish Sovereign Offline Engine</div>
    </div>
    <div class="sign-box"><div>हस्ताक्षर ज्योतिषाचार्य</div></div>
  </div>
</div>
</body>
</html>''';
  }

  static String _personBlock(
    String label,
    Client client,
    ChartPayload chart,
    String svg,
  ) {
    final PlanetPosition? moon = chart.planets['moon'];
    final String moonInfo = moon == null
        ? '—'
        : '${moon.rashiName} · ${moon.nakshatraName} (${moon.pada})';
    return '''<div class="chart-card">
  <div style="font-weight:700;color:#4B3F9E;margin-bottom:1.5mm;">${_e(label)}: ${_e(client.name)}</div>
  <div style="font-size:8pt;color:#5E5B75;margin-bottom:2mm;">${_e(client.dob)} · ${_e(client.tob)} · ${_e(client.placeName)}</div>
  <div style="font-size:8pt;font-weight:600;margin-bottom:2mm;">चन्द्र: ${_e(moonInfo)}</div>
  $svg
</div>''';
  }

  static String _buildKootaRows(GunMilanResult result, String panchadha) {
    final StringBuffer sb = StringBuffer();
    for (final KootaScore k in result.kootas) {
      final String detailHtml = k.name == 'ग्रह मैत्री' && panchadha.isNotEmpty
          ? '${_e(k.detail)} · पञ्चधा: ${_e(panchadha)}'
          : _e(k.detail);
      sb.writeln(
        '<tr><td><b>${_e(k.name)}</b></td><td>$detailHtml</td>'
        '<td class="num">${_fmtScore(k.got)} / ${_fmtScore(k.max)}</td></tr>',
      );
    }
    return sb.toString();
  }
}
