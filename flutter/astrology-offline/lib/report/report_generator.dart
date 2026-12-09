// Vedic Kundli A4 HTML Report & SVG Kundli Generator.
// Planetary daily velocity (Gati) & ecliptic latitude (Shar / Vikshepa).
// NASVEN Jyotish Offline. Pure Dart. Rule 12 & Rule 17 compliant.

import 'dart:convert';

import 'package:flutter/material.dart';

import '../data/app_database.dart';
import '../data/client.dart';
import '../data/geo_format.dart';
import '../engine/chart_calculator.dart';
import '../engine/constants.dart';
import '../engine/ashtakavarga.dart';
import '../engine/dasha.dart';
import '../engine/karakas.dart';
import '../engine/varga.dart';
import '../engine/yogas.dart';
import '../engine/panchang.dart';
import '../widgets/north_indian_chart.dart';
import '../theme/graha_colors.dart';
import 'report_sections.dart';

class ReportGenerator {
  const ReportGenerator._();

  // Print translation of the app's "नक्षत्र-रात" tokens: foregrounds and rules
  // take the app's indigo + antique gold; the warm ivory paper boxes stay,
  // because a printed kundli lives on paper, not on the night gradient.
  static String _hex(Color c) {
    String h(double v) => (v * 255).round().toRadixString(16).padLeft(2, '0');
    return '#${h(c.r)}${h(c.g)}${h(c.b)}'.toUpperCase();
  }

  /// Escapes user-entered text before it reaches the HTML report.
  ///
  /// A client called `A & B <Sons>` must not break the layout or inject a tag.
  static String _e(Object? value) =>
      const HtmlEscape(HtmlEscapeMode.element).convert('${value ?? ''}');

  static const _houseCenters = [
    [200, 88], [100, 40], [48, 88], [88, 200],
    [48, 312], [100, 360], [200, 312], [300, 360],
    [352, 312], [312, 200], [352, 88], [300, 40],
  ];

  /// Fixed sign cells for the South Indian ring: rashi → [column, row].
  static const Map<int, List<int>> _southCells = <int, List<int>>{
    12: <int>[0, 0], 1: <int>[1, 0], 2: <int>[2, 0], 3: <int>[3, 0],
    11: <int>[0, 1], 4: <int>[3, 1],
    10: <int>[0, 2], 5: <int>[3, 2],
    9: <int>[0, 3], 8: <int>[1, 3], 7: <int>[2, 3], 6: <int>[3, 3],
  };

  /// Generates clean vector SVG for the North Indian Diamond Kundli.
  static String buildNorthIndianSvg(ChartPayload chart, {int size = 300}) {
    final sb = StringBuffer();
    sb.writeln('<svg viewBox="0 0 400 400" width="$size" height="$size" '
        'xmlns="http://www.w3.org/2000/svg" class="kundli-svg" '
        'style="background:#fffdf9; border:1.5px solid #9A6B12; border-radius:4px;">');
    sb.writeln('  <line x1="0" y1="0" x2="400" y2="400" stroke="#9A6B12" stroke-width="1.5"/>');
    sb.writeln('  <line x1="0" y1="400" x2="400" y2="0" stroke="#9A6B12" stroke-width="1.5"/>');
    sb.writeln('  <polygon points="200,0 400,200 200,400 0,200" fill="none" stroke="#9A6B12" stroke-width="1.5"/>');

    for (int i = 1; i <= 12; i++) {
      final detail = chart.houses[i];
      if (detail == null) continue;
      final cx = _houseCenters[i - 1][0];
      final cy = _houseCenters[i - 1][1];

      sb.writeln('  <text x="$cx" y="${cy - 12}" fill="#9A6B12" '
          'font-size="13" font-weight="bold" text-anchor="middle" font-family="sans-serif">${detail.rashi}</text>');

      if (detail.planets.isNotEmpty) {
        // Same graha colours as the on-screen chart (phase 2), so the
        // printout and the phone agree planet by planet.
        final spans = detail.planets.map((p) {
          final String ink = _hex(GrahaColors.forGraha(
            p,
            dark: false,
            fallback: const Color(0xFF1B1A2B),
          ));
          return '<tspan fill="$ink">${_e(planetHindiAbbr[p] ?? p)} </tspan>';
        }).join();
        sb.writeln('  <text x="$cx" y="${cy + 8}" fill="#1B1A2B" '
            'font-size="14" font-weight="600" text-anchor="middle" font-family="sans-serif">$spans</text>');
      }
    }
    sb.writeln('</svg>');
    return sb.toString();
  }

  /// Generates the fixed-rashi South Indian Kundli as vector SVG.
  static String buildSouthIndianSvg(ChartPayload chart, {int size = 300}) {
    final sb = StringBuffer();
    sb.writeln('<svg viewBox="0 0 400 400" width="$size" height="$size" '
        'xmlns="http://www.w3.org/2000/svg" class="kundli-svg" '
        'style="background:#fffdf9; border:1.5px solid #9A6B12; border-radius:4px;">');

    // Ring separators; the central 2×2 stays open.
    sb.writeln('  <line x1="0" y1="100" x2="400" y2="100" stroke="#9A6B12" stroke-width="1"/>');
    sb.writeln('  <line x1="0" y1="300" x2="400" y2="300" stroke="#9A6B12" stroke-width="1"/>');
    sb.writeln('  <line x1="0" y1="200" x2="100" y2="200" stroke="#9A6B12" stroke-width="1"/>');
    sb.writeln('  <line x1="300" y1="200" x2="400" y2="200" stroke="#9A6B12" stroke-width="1"/>');
    for (int i = 1; i < 4; i++) {
      final int x = i * 100;
      sb.writeln('  <line x1="$x" y1="0" x2="$x" y2="100" stroke="#9A6B12" stroke-width="1"/>');
      sb.writeln('  <line x1="$x" y1="300" x2="$x" y2="400" stroke="#9A6B12" stroke-width="1"/>');
    }

    for (final MapEntry<int, List<int>> cell in _southCells.entries) {
      final int rashi = cell.key;
      final int col = cell.value[0];
      final int row = cell.value[1];
      final int left = col * 100;
      final int top = row * 100;
      final int cx = left + 50;
      final int cy = top + 50;
      final HouseDetail? detail = _houseForRashi(chart, rashi);

      sb.writeln('  <text x="${left + 14}" y="${top + 18}" fill="#9A6B12" '
          'font-size="11" font-weight="bold" text-anchor="middle" font-family="sans-serif">$rashi</text>');

      if (detail != null && detail.planets.isNotEmpty) {
        final spans = detail.planets.map((p) {
          final String ink = _hex(GrahaColors.forGraha(
            p,
            dark: false,
            fallback: const Color(0xFF1B1A2B),
          ));
          return '<tspan fill="$ink">${_e(planetHindiAbbr[p] ?? p)} </tspan>';
        }).join();
        sb.writeln('  <text x="$cx" y="${cy + 8}" fill="#1B1A2B" '
            'font-size="14" font-weight="600" text-anchor="middle" font-family="sans-serif">$spans</text>');
      }

      if (rashi == chart.lagnaRashi) {
        sb.writeln('  <line x1="${left + 3}" y1="${top + 30}" '
            'x2="${left + 30}" y2="${top + 3}" stroke="#9A6B12" stroke-width="2"/>');
      }
    }
    sb.writeln('</svg>');
    return sb.toString();
  }

  static HouseDetail? _houseForRashi(ChartPayload chart, int rashi) {
    for (final HouseDetail house in chart.houses.values) {
      if (house.rashi == rashi) return house;
    }
    return null;
  }

  /// [fontFaceCss] optionally carries embedded @font-face rules (base64
  /// bundled fonts) so preview/PDF render in the app's own typefaces
  /// instead of the WebView's system fonts. Empty = system fallback.
  static String generateHtml({
    required Client client,
    required AstrologerProfile? profile,
    required ChartPayload chart,
    required PanchangDetail panchang,
    required DashaTreeResult dasha,
    String fontFaceCss = '',
  }) {
    final String profName = _e(profile?.name ?? 'ज्योतिषाचार्य');
    final String firmName = _e(profile?.firmName ?? 'वैदिक ज्योतिष परामर्श केंद्र');
    final String contact = _e([
      if (profile?.phone != null && profile!.phone!.isNotEmpty) 'दूरभाष: ${profile.phone}',
      if (profile?.email != null && profile!.email!.isNotEmpty) profile.email,
      if (profile?.address != null && profile!.address!.isNotEmpty) profile.address,
    ].join(' · '));

    final svg = buildNorthIndianSvg(chart, size: 300);
    final southSvg = buildSouthIndianSvg(chart, size: 260);
    final planetsRows = _buildPlanetsRows(chart);
    final dashaRows = _buildDashaRows(dasha);
    final analysisSections = _buildAnalysisSections(chart);
    final extendedSections = ReportSections.extended(
      client: client,
      chart: chart,
      panchang: panchang,
      dasha: dasha,
    );

    return '''<!DOCTYPE html>
<html lang="hi">
<head>
<meta charset="utf-8">
<title>${_e(client.name)} — जन्म कुण्डली रिपोर्ट</title>
<style>
$fontFaceCss
  @page { size: A4 portrait; margin: 12mm 10mm; }
  * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  body { font-family: "Hind", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Noto Sans Devanagari", sans-serif; font-size: 10pt; color: #1B1A2B; margin: 0; background: #fff; }
  .sheet { width: 100%; max-width: 210mm; margin: 0 auto; }
  .head { border: 1.5pt solid #9A6B12; border-radius: 6px; padding: 4mm 6mm; text-align: center; background: #fffdf9; margin-bottom: 4mm; }
  .head .om { font-size: 11pt; color: #9A6B12; font-weight: bold; margin-bottom: 1mm; }
  .head .firm { font-family: "Rozha One", "Noto Serif Devanagari", Georgia, serif; font-size: 15pt; font-weight: 800; color: #4B3F9E; }
  .head .astro { font-size: 11pt; font-weight: 600; color: #3A3752; margin-top: 1mm; }
  .head .meta { font-size: 8.5pt; color: #5E5B75; margin-top: 1mm; }
  .sec-title { font-family: "Rozha One", "Noto Serif Devanagari", Georgia, serif; font-size: 11pt; font-weight: bold; color: #4B3F9E; border-bottom: 1pt solid #CFC9E4; padding-bottom: 1mm; margin: 3mm 0 2mm; }
  .grid-2 { display: flex; gap: 4mm; }
  .col-1 { flex: 1; }
  .info-box { background: #FBFAFE; border: 0.8pt solid #E2DEF0; border-radius: 4px; padding: 2.5mm 3.5mm; font-size: 9pt; }
  .info-row { display: flex; justify-content: space-between; padding: 1mm 0; border-bottom: 0.4pt dashed #E6E2F2; }
  .info-row:last-child { border-bottom: none; }
  .info-label { color: #5E5B75; font-weight: 500; }
  .info-val { font-weight: 600; color: #1B1A2B; }
  .kundli-wrap { display: flex; justify-content: center; align-items: center; }
  table { width: 100%; border-collapse: collapse; font-size: 8pt; margin-top: 1.5mm; }
  th, td { border: 0.5pt solid #CFC9E4; padding: 1.2mm 1.5mm; text-align: left; }
  th { background: #EFEBF9; color: #4B3F9E; font-weight: 700; font-size: 8pt; }
  td.num { text-align: right; }
  .foot { margin-top: 6mm; border-top: 1pt solid #9A6B12; padding-top: 2.5mm; display: flex; justify-content: space-between; font-size: 8pt; color: #5E5B75; align-items: flex-end; }
  .sign-box { text-align: center; min-width: 45mm; border-top: 0.8pt dashed #9A6B12; padding-top: 1.5mm; margin-top: 6mm; }
  @media print {
    /* Whole tables and blocks stay on one page where possible, and a table
       header repeats on every page — the previous printout broke sections
       across pages with the heading stranded at the bottom of the sheet. */
    thead { display: table-header-group; }
    tr, .info-row, .head, .info-box, .foot { break-inside: avoid; page-break-inside: avoid; }
    .sec-title { break-after: avoid; page-break-after: avoid; }
    table { break-inside: auto; page-break-inside: auto; }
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

  <div class="sec-title">जातक जन्म विवरण (Client Particulars)</div>
  <div class="info-box">
    <div class="grid-2">
      <div class="col-1">
        <div class="info-row"><span class="info-label">जातक का नाम:</span><span class="info-val">${_e(client.name)}</span></div>
        <div class="info-row"><span class="info-label">जन्म तिथि:</span><span class="info-val">${_e(client.dob)}</span></div>
        <div class="info-row"><span class="info-label">जन्म समय:</span><span class="info-val">${_e(client.tob)}</span></div>
        <div class="info-row"><span class="info-label">पिता का नाम:</span><span class="info-val">${_e(client.fatherName ?? '—')}</span></div>
      </div>
      <div class="col-1">
        <div class="info-row"><span class="info-label">जन्म स्थान:</span><span class="info-val">${_e(client.placeName)}</span></div>
        <div class="info-row"><span class="info-label">अक्षांश / रेखांश:</span><span class="info-val">${formatLatitude(client.lat)}, ${formatLongitude(client.lon)}</span></div>
        <div class="info-row"><span class="info-label">टाइमज़ोन:</span><span class="info-val">${formatUtcOffset(client.tzOffset)}</span></div>
        <div class="info-row"><span class="info-label">माता का नाम:</span><span class="info-val">${_e(client.motherName ?? '—')}</span></div>
      </div>
    </div>
  </div>

  <div class="sec-title">लग्न कुण्डली एवं दैनिक पंचांग</div>
  <div class="grid-2">
    <div class="col-1 kundli-wrap">
      $svg
    </div>
    <div class="col-1">
      <div class="info-box" style="height: 100%;">
        <div style="font-weight: bold; color: #4B3F9E; margin-bottom: 1.5mm;">पंचांग शुद्धि विवरण</div>
        <div class="info-row"><span class="info-label">तिथि:</span><span class="info-val">${panchang.paksha} ${panchang.tithiName}</span></div>
        <div class="info-row"><span class="info-label">वार:</span><span class="info-val">${panchang.vaarName}</span></div>
        <div class="info-row"><span class="info-label">नक्षत्र:</span><span class="info-val">${panchang.nakshatraName} (चरण ${panchang.pada})</span></div>
        <div class="info-row"><span class="info-label">नक्षत्र स्वामी:</span><span class="info-val">${panchang.nakshatraLord}</span></div>
        <div class="info-row"><span class="info-label">योग:</span><span class="info-val">${panchang.yogaName}</span></div>
        <div class="info-row"><span class="info-label">करण:</span><span class="info-val">${panchang.karanaName}</span></div>
        <div class="info-row"><span class="info-label">सूर्योदय:</span><span class="info-val">${panchang.sunriseTime}</span></div>
        <div class="info-row"><span class="info-label">सूर्यास्त:</span><span class="info-val">${panchang.sunsetTime}</span></div>
        <div class="info-row"><span class="info-label">अयन:</span><span class="info-val">लाहिरी चित्रापक्ष अयनांश</span></div>
      </div>
    </div>
  </div>

  <div class="sec-title">दक्षिण भारतीय कुण्डली (South Indian)</div>
  <div class="kundli-wrap">
    $southSvg
  </div>

  <div class="sec-title">ग्रह स्पष्ट, गति एवं शर स्थिति (Planetary Motion & Latitude)</div>
  <table>
    <thead>
      <tr>
        <th>ग्रह</th><th>राशि</th><th>रेखांश</th><th>दैनिक गति</th><th>स्थिति</th><th>शर (अक्षांश)</th><th>शर गति</th><th>नक्षत्र (चरण)</th><th>स्वामी</th>
      </tr>
    </thead>
    <tbody>
      $planetsRows
    </tbody>
  </table>

  <div class="sec-title">विंशोत्तरी महादशा चक्र (Vimshottari Dasha)</div>
  <table>
    <thead>
      <tr>
        <th>महादशा</th><th>प्रारंभ तिथि</th><th>समाप्ति तिथि</th><th>अवधि (वर्ष)</th>
      </tr>
    </thead>
    <tbody>
      $dashaRows
    </tbody>
  </table>

  $analysisSections

  $extendedSections

  <div class="foot">
    <div>
      <div>${_e(profile?.footerNote ?? '॥ सर्वे भवन्तु सुखिनः सर्वे सन्तु निरामयाः ॥')}</div>
      <div style="font-size: 7.5pt; color: #8B88A3; margin-top: 1mm;">इंजन $engineVersion · NASVEN Jyotish Sovereign Offline Engine</div>
    </div>
    <div class="sign-box">
      <div>हस्ताक्षर ज्योतिषाचार्य</div>
    </div>
  </div>
</div>
</body>
</html>''';
  }

  static String _buildPlanetsRows(ChartPayload chart) {
    final sb = StringBuffer();
    for (final p in chart.planets.values) {
      final isLagna = p.nameHindi == 'लग्न';
      final statusBadge = isLagna
          ? '—'
          : (p.isRetrograde ? '<span style="color:#c0392b;font-weight:bold;">वक्री</span>' : p.gatiType);
      final gatiStr = isLagna ? '—' : p.formattedGati;
      final sharStr = isLagna ? '—' : p.formattedShar;
      final sharGatiStr = isLagna ? '—' : p.formattedSharGati;

      sb.writeln('''<tr>
  <td><b>${_e(p.nameHindi)}</b></td>
  <td>${_e(p.rashiName)}</td>
  <td class="num">${p.formattedDegree}</td>
  <td class="num">$gatiStr</td>
  <td style="text-align:center;">$statusBadge</td>
  <td class="num">$sharStr</td>
  <td class="num">$sharGatiStr</td>
  <td>${_e(p.nakshatraName)} (${p.pada})</td>
  <td>${_e(p.nakshatraLord)}</td>
</tr>''');
    }
    return sb.toString();
  }

  static String _buildDashaRows(DashaTreeResult dasha) {
    final sb = StringBuffer();
    // वर्तमान शृंखला — the live mahadasha→pran chain, so the printed
    // report names the same deep level the app screen shows.
    if (dasha.currentMahadasha != null) {
      final List<String> chain = <String>[
        '${_e(dasha.currentMahadasha!.lordHindi)} महादशा',
        if (dasha.currentAntardasha != null)
          '${_e(dasha.currentAntardasha!.lordHindi)} अंतर्दशा',
        if (dasha.currentPratyantar != null)
          '${_e(dasha.currentPratyantar!.lordHindi)} प्रत्यंतर',
        if (dasha.currentSukshma != null)
          '${_e(dasha.currentSukshma!.lordHindi)} सूक्ष्म',
        if (dasha.currentPran != null) '${_e(dasha.currentPran!.lordHindi)} प्राण',
      ];
      sb.writeln(
        '<tr><td colspan="4"><b>वर्तमान:</b> ${chain.join(' · ')}</td></tr>',
      );
    }
    for (final m in dasha.mahadashas) {
      final s = '${m.startDate.year}-${m.startDate.month.toString().padLeft(2, '0')}-${m.startDate.day.toString().padLeft(2, '0')}';
      final e = '${m.endDate.year}-${m.endDate.month.toString().padLeft(2, '0')}-${m.endDate.day.toString().padLeft(2, '0')}';
      sb.writeln('''<tr>
  <td><b>${_e(m.lordHindi)} महादशा</b></td>
  <td>$s</td>
  <td>$e</td>
  <td class="num">${m.durationYears} वर्ष</td>
</tr>''');
    }
    return sb.toString();
  }

  /// The deeper readings the app shows on screen, so the printed report is not
  /// thinner than the app: navamsha and dashamsha positions, the sarvashtakavarga
  /// row, the yogas that were detected, and the Jaimini karakas.
  static String _buildAnalysisSections(ChartPayload chart) {
    final StringBuffer out = StringBuffer();

    // --- vargas -------------------------------------------------------------
    final ChartPayload d9 = VargaEngine.buildChart(chart, 9);
    final ChartPayload d10 = VargaEngine.buildChart(chart, 10);
    out.writeln('<div class="sec-title">वर्ग स्थिति — नवांश (D9) एवं दशांश (D10)</div>');
    out.writeln('<table><thead><tr><th>ग्रह</th><th>D9 राशि</th><th>D10 राशि</th></tr></thead><tbody>');
    for (final String id in <String>[
      'sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn', 'rahu', 'ketu',
    ]) {
      final String name = chart.planets[id]?.nameHindi ?? id;
      final String r9 = d9.planets[id]?.rashiName ?? '—';
      final String r10 = d10.planets[id]?.rashiName ?? '—';
      out.writeln('<tr><td>${_e(name)}</td><td>${_e(r9)}</td><td>${_e(r10)}</td></tr>');
    }
    out.writeln('</tbody></table>');

    // --- ashtakavarga -------------------------------------------------------
    final AshtakavargaResult av = AshtakavargaEngine.calculate(chart);
    out.writeln('<div class="sec-title">सर्वाष्टकवर्ग बिन्दु</div>');
    out.writeln('<table><thead><tr>');
    for (int i = 0; i < 12; i++) {
      out.writeln('<th>${rashiNamesHindi[i]}</th>');
    }
    out.writeln('</tr></thead><tbody><tr>');
    for (int i = 0; i < 12; i++) {
      out.writeln('<td class="num">${av.sav[i]}</td>');
    }
    out.writeln('</tr></tbody></table>');
    out.writeln(
        '<div style="font-size:7.5pt;color:#5E5B75;margin-top:1mm;">कुल ${av.total} बिन्दु · 28 से अधिक बिन्दु वाली राशि गोचर में शुभ</div>');

    // --- yogas --------------------------------------------------------------
    final List<Yoga> yogas = YogaEngine.detect(chart);
    out.writeln('<div class="sec-title">कुण्डली में योग</div>');
    if (yogas.isEmpty) {
      out.writeln('<div style="font-size:8.5pt;color:#5E5B75;">कोई विशेष योग नहीं मिला।</div>');
    } else {
      out.writeln('<table><thead><tr><th>योग</th><th>आधार</th></tr></thead><tbody>');
      for (final Yoga y in yogas) {
        out.writeln('<tr><td>${_e(y.name)}</td><td>${_e(y.detail)}</td></tr>');
      }
      out.writeln('</tbody></table>');
    }

    // --- karakas ------------------------------------------------------------
    final KarakaResult kr = KarakaEngine.calculate(chart);
    out.writeln('<div class="sec-title">जैमिनी कारक</div>');
    out.writeln('<table><thead><tr><th>कारक</th><th>ग्रह</th><th>अर्थ</th></tr></thead><tbody>');
    for (final Karaka k in kr.karakas) {
      out.writeln('<tr><td>${_e(k.nameHindi)}</td><td>${_e(k.grahaHindi)}</td><td>${_e(k.meaning)}</td></tr>');
    }
    out.writeln('</tbody></table>');

    return out.toString();
  }
}
