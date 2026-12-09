// Extended A4 report sections: Yogini dasha, Shadbala and Bhava Chalit.
//
// Kept out of report_generator.dart so the printable shell stays small. Every
// user- or engine-supplied string is HTML-escaped before it reaches the page.

import 'dart:convert';

import '../data/client.dart';
import '../engine/bhava_chalit.dart';
import '../engine/chart_calculator.dart';
import '../engine/dasha.dart';
import '../engine/panchang.dart';
import '../engine/shadbala.dart';
import '../engine/sun_time_utils.dart';
import '../engine/yogini_dasha.dart';

class ReportSections {
  const ReportSections._();

  /// A graha at or above [BalaRow.required] is बलवान; down to this fraction of
  /// the minimum it still reads as सामान्य, and below that as निर्बल. The 0.85
  /// cut is a product choice (a graha within ~1 rūpa of the classical minimum
  /// should not be flagged as weak in a printed report), not a BPHS number.
  static const double _normalFraction = 0.85;

  static const String _noteStyle =
      'font-size:8pt;color:#5E5B75;margin-bottom:1mm;';

  static String _e(Object? value) =>
      const HtmlEscape(HtmlEscapeMode.element).convert('${value ?? ''}');

  static String _date(DateTime d) =>
      '${d.year}-${d.month.toString().padLeft(2, '0')}-'
      '${d.day.toString().padLeft(2, '0')}';

  /// The three sections the app shows on screen but the printed report used to
  /// omit: Yogini dasha, the six-fold Shadbala and the cusp (bhava chalit)
  /// chart.
  static String extended({
    required Client client,
    required ChartPayload chart,
    required PanchangDetail panchang,
    required DashaTreeResult dasha,
  }) {
    final StringBuffer out = StringBuffer();
    _writeShadbala(out, client, chart, panchang);
    _writeYogini(out, dasha);
    _writeBhavaChalit(out, chart);
    return out.toString();
  }

  static void _writeShadbala(
    StringBuffer out,
    Client client,
    ChartPayload chart,
    PanchangDetail panchang,
  ) {
    final DateTime? utc = client.tryToUtcDateTime();
    if (utc == null) {
      out.writeln('<div class="sec-title">षड्बल (Shadbala)</div>');
      out.writeln(
        '<div style="$_noteStyle">जन्म तिथि/समय अमान्य — षड्बल उपलब्ध नहीं।</div>',
      );
      return;
    }
    final bool? dayBirth = isBirthBetweenSunTimes(
      client.tob,
      panchang.sunriseTime,
      panchang.sunsetTime,
    );
    final ShadbalaResult result = ShadbalaEngine.calculate(
      chart,
      utcTime: utc,
      dayBirth: dayBirth,
    );

    out.writeln('<div class="sec-title">षड्बल (Shadbala)</div>');
    out.writeln(
      '<div style="$_noteStyle">'
      'बलवान: ${_e(result.strongest)} · निर्बल: ${_e(result.weakest)} · '
      '60 षष्ट्यंश = 1 रूप'
      // Say so when the sunrise/sunset strings could not be parsed and the
      // engine had to fall back to a UTC-hour day/night guess.
      '${dayBirth == null ? ' · दिन/रात अनुमानित' : ''}</div>',
    );
    out.writeln(
      '<table><thead><tr><th>ग्रह</th><th>स्थान</th><th>दिग्</th><th>काल</th>'
      '<th>चेष्टा</th><th>नैसर्गिक</th><th>दृक्</th><th>कुल (रूप)</th>'
      '<th>स्थिति</th></tr></thead><tbody>',
    );
    for (final BalaRow r in result.rows) {
      final bool strong = r.rupas >= r.required;
      final String status = strong
          ? 'बलवान'
          : (r.rupas >= r.required * _normalFraction ? 'सामान्य' : 'निर्बल');
      out.writeln(
        '<tr><td>${_e(r.grahaHindi)}</td>'
        '<td class="num">${r.sthana.toStringAsFixed(0)}</td>'
        '<td class="num">${r.dig.toStringAsFixed(0)}</td>'
        '<td class="num">${r.kala.toStringAsFixed(0)}</td>'
        '<td class="num">${r.cheshta.toStringAsFixed(0)}</td>'
        '<td class="num">${r.naisargika.toStringAsFixed(0)}</td>'
        '<td class="num">${r.drik.toStringAsFixed(0)}</td>'
        '<td class="num">${r.rupas.toStringAsFixed(2)}</td>'
        '<td>$status</td></tr>',
      );
    }
    out.writeln('</tbody></table>');
  }

  static void _writeYogini(StringBuffer out, DashaTreeResult dasha) {
    final DateTime? birth = dasha.birthDateUtc;
    final double? moon = dasha.moonNirayanaLon;
    if (birth == null || moon == null || !moon.isFinite) {
      out.writeln('<div class="sec-title">योगिनी महादशा चक्र (36 वर्ष)</div>');
      out.writeln(
        '<div style="$_noteStyle">जन्म-काल या चन्द्र स्थिति अनुपलब्ध — '
        'योगिनी दशा उपलब्ध नहीं।</div>',
      );
      return;
    }

    // Anchor "current" periods to the same target instant as the Vimshottari
    // section so a regenerated PDF reports the same dasha. When the caller did
    // not fix a target, the engine defaults to now; we then leave the current
    // markers out, keeping the printed table reproducible.
    final DateTime? target = dasha.targetDateUtc;
    final YoginiDashaResult yogini = YoginiDashaEngine.calculate(
      birthDateUtc: birth,
      moonNirayanaLon: moon,
      targetDateUtc: target,
    );

    out.writeln('<div class="sec-title">योगिनी महादशा चक्र (36 वर्ष)</div>');
    final YoginiMahadashaPeriod? md = yogini.currentMahadasha;
    final YoginiAntardashaPeriod? ad = yogini.currentAntardasha;
    final YoginiPratyantarPeriod? pd = yogini.currentPratyantar;
    final List<String> chain = <String>[
      'प्रारंभ: ${_e(yogini.startingYogini)} (${_e(yogini.startingLord)})',
      'जन्म-शेष: ${yogini.balanceYearsAtBirth.toStringAsFixed(2)} वर्ष',
      if (target != null && md != null)
        'वर्तमान: ${_e(md.yoginiName)} महादशा',
      if (target != null && ad != null) '${_e(ad.yoginiName)} अंतर्दशा',
      if (target != null && pd != null) '${_e(pd.yoginiName)} प्रत्यंतर',
    ];
    out.writeln('<div style="$_noteStyle">${chain.join(' · ')}</div>');
    out.writeln(
      '<table><thead><tr><th>योगिनी</th><th>स्वामी</th><th>प्रारंभ</th>'
      '<th>समाप्ति</th><th>अवधि</th></tr></thead><tbody>',
    );
    for (final YoginiMahadashaPeriod m in yogini.mahadashas) {
      out.writeln(
        '<tr><td>${_e(m.yoginiName)}</td><td>${_e(m.lordHindi)}</td>'
        '<td>${_date(m.startDate)}</td><td>${_date(m.endDate)}</td>'
        '<td class="num">${m.durationYears.toStringAsFixed(0)} वर्ष</td></tr>',
      );
    }
    out.writeln('</tbody></table>');
  }

  static void _writeBhavaChalit(StringBuffer out, ChartPayload chart) {
    final BhavaChalitResult result = BhavaChalitEngine.calculate(chart);
    out.writeln('<div class="sec-title">भाव चलित</div>');
    out.writeln(
      '<div style="$_noteStyle">'
      'लग्न ${result.lagnaLongitude.toStringAsFixed(2)}° से प्रत्येक 30° का भाव'
      '</div>',
    );
    out.writeln(
      '<table><thead><tr><th>ग्रह</th><th>राशि</th><th>राशि-भाव</th>'
      '<th>चलित भाव</th><th>टिप्पणी</th></tr></thead><tbody>',
    );
    for (final BhavaRow r in result.rows) {
      out.writeln(
        '<tr><td>${_e(r.bodyHindi)}</td><td>${_e(r.rashiName)}</td>'
        '<td class="num">${r.rashiHouse}</td>'
        '<td>${_e(BhavaChalitEngine.bhavaName(r.bhava))}</td>'
        '<td>${r.shifted ? 'चलित में बदला' : '—'}</td></tr>',
      );
    }
    out.writeln('</tbody></table>');
  }
}
