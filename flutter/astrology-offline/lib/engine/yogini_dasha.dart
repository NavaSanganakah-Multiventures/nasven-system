// Yogini Dasha (36-year classical cycle) calculation engine.
// Matches BPHS and NASVEN backend Yogini specification. Rule 12 (< 250 lines).

import 'constants.dart';

const double _daysPerYear = 365.24219;
const int _msPerDay = 86400000;

const List<String> yoginiNamesHindi = <String>[
  'मंगला', 'पिंगला', 'धान्या', 'भ्रामरी',
  'भद्रिका', 'उल्का', 'सिद्धा', 'संकटा',
];

const Map<String, int> _yoginiIndexByName = <String, int>{
  'मंगला': 0,
  'पिंगला': 1,
  'धान्या': 2,
  'भ्रामरी': 3,
  'भद्रिका': 4,
  'उल्का': 5,
  'सिद्धा': 6,
  'संकटा': 7,
};

const List<String> yoginiLordsHindi = <String>[
  'चन्द्र', 'सूर्य', 'गुरु', 'मंगल',
  'बुध', 'शनि', 'शुक्र', 'राहु',
];

const List<int> yoginiYears = <int>[1, 2, 3, 4, 5, 6, 7, 8];
const int yoginiTotalYears = 36;

class YoginiPratyantarPeriod {
  const YoginiPratyantarPeriod({
    required this.yoginiName,
    required this.lordHindi,
    required this.startDate,
    required this.endDate,
    required this.durationDays,
  });

  final String yoginiName;
  final String lordHindi;
  final DateTime startDate;
  final DateTime endDate;
  final double durationDays;

  bool contains(DateTime t) =>
      (t.isAfter(startDate) || t.isAtSameMomentAs(startDate)) &&
      t.isBefore(endDate);
}

class YoginiAntardashaPeriod {
  const YoginiAntardashaPeriod({
    required this.yoginiName,
    required this.lordHindi,
    required this.startDate,
    required this.endDate,
    required this.durationYears,
  });

  final String yoginiName;
  final String lordHindi;
  final DateTime startDate;
  final DateTime endDate;
  final double durationYears;

  bool contains(DateTime t) =>
      (t.isAfter(startDate) || t.isAtSameMomentAs(startDate)) &&
      t.isBefore(endDate);
}

class YoginiMahadashaPeriod {
  const YoginiMahadashaPeriod({
    required this.yoginiName,
    required this.lordHindi,
    required this.startDate,
    required this.endDate,
    required this.durationYears,
    required this.antardashas,
  });

  final String yoginiName;
  final String lordHindi;
  final DateTime startDate;
  final DateTime endDate;
  final double durationYears;
  final List<YoginiAntardashaPeriod> antardashas;

  bool contains(DateTime t) =>
      (t.isAfter(startDate) || t.isAtSameMomentAs(startDate)) &&
      t.isBefore(endDate);
}

class YoginiDashaResult {
  const YoginiDashaResult({
    required this.startingYogini,
    required this.startingLord,
    required this.balanceYearsAtBirth,
    required this.mahadashas,
    this.currentMahadasha,
    this.currentAntardasha,
    this.currentPratyantar,
  });

  final String startingYogini;
  final String startingLord;
  final double balanceYearsAtBirth;
  final List<YoginiMahadashaPeriod> mahadashas;
  final YoginiMahadashaPeriod? currentMahadasha;
  final YoginiAntardashaPeriod? currentAntardasha;
  final YoginiPratyantarPeriod? currentPratyantar;
}

class YoginiDashaEngine {
  const YoginiDashaEngine._();

  /// Starting Yogini index (`0..7`) for 0-based [nakshatraIndex] (`0..26`).
  /// Formula: `(nakshatraNum + 3) % 8` with `0` mapped to `8` (Sankata, idx 7).
  static int startingIndexForNakshatra(int nakshatraIndex) {
    final int nakshatraNum = nakshatraIndex.clamp(0, 26) + 1;
    final int raw = (nakshatraNum + 3) % 8;
    return raw == 0 ? 7 : raw - 1;
  }

  static YoginiDashaResult calculate({
    required DateTime birthDateUtc,
    required double moonNirayanaLon,
    DateTime? targetDateUtc,
  }) {
    if (!moonNirayanaLon.isFinite) {
      throw ArgumentError.value(moonNirayanaLon, 'moonNirayanaLon', 'must be finite');
    }
    final double normMoon = ((moonNirayanaLon % 360.0) + 360.0) % 360.0;
    final double nakExact = normMoon / degPerNakshatra;
    final int nakIndex = nakExact.floor().clamp(0, 26);
    final double passedFraction = nakExact - nakIndex;

    final int startIdx = startingIndexForNakshatra(nakIndex);
    final int firstYears = yoginiYears[startIdx];
    final double elapsedYears = firstYears * passedFraction;
    final double balanceYears = firstYears * (1.0 - passedFraction);

    final int elapsedMs = (elapsedYears * _daysPerYear * _msPerDay).round();
    DateTime mdStart = birthDateUtc.subtract(Duration(milliseconds: elapsedMs));

    final DateTime target = targetDateUtc ?? DateTime.now().toUtc();
    final List<YoginiMahadashaPeriod> mahadashas = <YoginiMahadashaPeriod>[];
    YoginiMahadashaPeriod? activeMd;
    YoginiAntardashaPeriod? activeAd;

    final int spanYears = target.year - birthDateUtc.year;
    final int maxCycles =
        spanYears <= 0 ? 1 : (spanYears ~/ yoginiTotalYears) + 2;
    int cycle = 0;
    while (cycle == 0 || (mdStart.isBefore(target) && cycle < maxCycles)) {
      for (int i = 0; i < 8; i++) {
        final int idx = (startIdx + i) % 8;
        final int mdYears = yoginiYears[idx];
        final int mdMs = (mdYears * _daysPerYear * _msPerDay).round();
        final DateTime mdEnd = mdStart.add(Duration(milliseconds: mdMs));

        final List<YoginiAntardashaPeriod> ads = <YoginiAntardashaPeriod>[];
        DateTime adStart = mdStart;
        for (int j = 0; j < 8; j++) {
          final int adIdx = (idx + j) % 8;
          final double adYears = (mdYears * yoginiYears[adIdx]) / yoginiTotalYears;
          final int adMs = (adYears * _daysPerYear * _msPerDay).round();
          final DateTime adEnd = j == 7 ? mdEnd : adStart.add(Duration(milliseconds: adMs));

          final YoginiAntardashaPeriod ad = YoginiAntardashaPeriod(
            yoginiName: yoginiNamesHindi[adIdx],
            lordHindi: yoginiLordsHindi[adIdx],
            startDate: adStart,
            endDate: adEnd,
            durationYears: adYears,
          );
          ads.add(ad);
          if (ad.contains(target)) activeAd = ad;
          adStart = adEnd;
        }

        final YoginiMahadashaPeriod md = YoginiMahadashaPeriod(
          yoginiName: yoginiNamesHindi[idx],
          lordHindi: yoginiLordsHindi[idx],
          startDate: mdStart,
          endDate: mdEnd,
          durationYears: mdYears.toDouble(),
          antardashas: ads,
        );
        mahadashas.add(md);
        if (md.contains(target)) activeMd = md;
        mdStart = mdEnd;
      }
      cycle++;
    }

    YoginiPratyantarPeriod? activePd;
    if (activeAd != null) {
      for (final YoginiPratyantarPeriod pd in pratyantardashas(activeAd)) {
        if (pd.contains(target)) {
          activePd = pd;
          break;
        }
      }
    }

    return YoginiDashaResult(
      startingYogini: yoginiNamesHindi[startIdx],
      startingLord: yoginiLordsHindi[startIdx],
      balanceYearsAtBirth: balanceYears,
      mahadashas: mahadashas,
      currentMahadasha: activeMd,
      currentAntardasha: activeAd,
      currentPratyantar: activePd,
    );
  }

  static List<YoginiPratyantarPeriod> pratyantardashas(
    YoginiAntardashaPeriod ad,
  ) {
    final int? startIdx = _yoginiIndexByName[ad.yoginiName];
    if (startIdx == null) {
      throw ArgumentError.value(ad.yoginiName, 'ad.yoginiName', 'Unknown Yogini');
    }
    final int totalMs = ad.endDate.difference(ad.startDate).inMilliseconds;
    final List<YoginiPratyantarPeriod> out = <YoginiPratyantarPeriod>[];
    DateTime cursor = ad.startDate;

    for (int j = 0; j < 8; j++) {
      final int idx = (startIdx + j) % 8;
      final double share = yoginiYears[idx] / yoginiTotalYears;
      final int ms = (totalMs * share).round();
      final DateTime end =
          j == 7 ? ad.endDate : cursor.add(Duration(milliseconds: ms));
      out.add(YoginiPratyantarPeriod(
        yoginiName: yoginiNamesHindi[idx],
        lordHindi: yoginiLordsHindi[idx],
        startDate: cursor,
        endDate: end,
        durationDays: end.difference(cursor).inMilliseconds / _msPerDay,
      ));
      cursor = end;
    }
    return out;
  }
}
