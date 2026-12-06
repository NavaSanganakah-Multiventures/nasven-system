// Vimshottari Mahadasha and Antardasha calculation engine.
// NASVEN Jyotish Offline. 100% offline pure Dart.

import 'constants.dart';

const double _daysPerYear = 365.24219; // Tropical solar year in days
const int _msPerDay = 86400000;

class AntardashaPeriod {
  const AntardashaPeriod({
    required this.lord,
    required this.lordHindi,
    required this.startDate,
    required this.endDate,
    required this.durationYears,
  });

  final String lord;
  final String lordHindi;
  final DateTime startDate;
  final DateTime endDate;
  final double durationYears;

  Map<String, Object?> toJson() => <String, Object?>{
    'lord': lordHindi,
    'start': startDate.toIso8601String(),
    'end': endDate.toIso8601String(),
    'years': double.parse(durationYears.toStringAsFixed(4)),
  };
}

class PratyantardashaPeriod {
  const PratyantardashaPeriod({
    required this.lordHindi,
    required this.startDate,
    required this.endDate,
    required this.durationDays,
  });

  final String lordHindi;
  final DateTime startDate;
  final DateTime endDate;
  final double durationDays;

  bool contains(DateTime t) =>
      (t.isAfter(startDate) || t.isAtSameMomentAs(startDate)) && t.isBefore(endDate);
}

class MahadashaPeriod {
  const MahadashaPeriod({
    required this.lord,
    required this.lordHindi,
    required this.startDate,
    required this.endDate,
    required this.durationYears,
    required this.antardashas,
  });

  final String lord;
  final String lordHindi;
  final DateTime startDate;
  final DateTime endDate;
  final double durationYears;
  final List<AntardashaPeriod> antardashas;

  Map<String, Object?> toJson() => <String, Object?>{
    'lord': lordHindi,
    'start': startDate.toIso8601String(),
    'end': endDate.toIso8601String(),
    'years': durationYears,
    'antardashas': antardashas.map((a) => a.toJson()).toList(),
  };
}

class DashaTreeResult {
  const DashaTreeResult({
    required this.startingLord,
    required this.balanceYearsAtBirth,
    required this.mahadashas,
    this.currentMahadasha,
    this.currentAntardasha,
  });

  final String startingLord;
  final double balanceYearsAtBirth;
  final List<MahadashaPeriod> mahadashas;
  final MahadashaPeriod? currentMahadasha;
  final AntardashaPeriod? currentAntardasha;

  Map<String, Object?> toJson() => <String, Object?>{
    'starting_lord': startingLord,
    'balance_years': double.parse(balanceYearsAtBirth.toStringAsFixed(4)),
    'current_mahadasha': currentMahadasha?.lordHindi,
    'current_antardasha': currentAntardasha?.lordHindi,
    'mahadashas': mahadashas.map((m) => m.toJson()).toList(),
  };
}

class DashaEngine {
  const DashaEngine._();

  /// Calculates complete 120-year Vimshottari Mahadasha and Antardasha tree.
  static DashaTreeResult calculateVimshottari({
    required DateTime birthDateUtc,
    required double moonNirayanaLon,
    DateTime? targetDateUtc,
  }) {
    final double normMoon = moonNirayanaLon % 360.0;
    final double nakExact = normMoon / degPerNakshatra;
    final int nakIndex = nakExact.floor().clamp(0, 26);
    final double passedFraction = nakExact - nakIndex;

    final int startingLordIndex = nakIndex % 9;
    final int firstLordTotalYears = vimshottariYears[startingLordIndex];
    final double elapsedYearsAtBirth = firstLordTotalYears * passedFraction;
    final double balanceYearsAtBirth = firstLordTotalYears * (1.0 - passedFraction);

    final int elapsedMs = (elapsedYearsAtBirth * _daysPerYear * _msPerDay).round();
    final DateTime nominalStart = birthDateUtc.subtract(Duration(milliseconds: elapsedMs));

    final List<MahadashaPeriod> mahadashas = <MahadashaPeriod>[];
    DateTime currentMdStart = nominalStart;

    final DateTime target = targetDateUtc ?? DateTime.now().toUtc();
    MahadashaPeriod? activeMd;
    AntardashaPeriod? activeAd;

    for (int i = 0; i < 9; i++) {
      final int lordIdx = (startingLordIndex + i) % 9;
      final int mdYears = vimshottariYears[lordIdx];
      final int mdDurationMs = (mdYears * _daysPerYear * _msPerDay).round();
      final DateTime currentMdEnd = currentMdStart.add(Duration(milliseconds: mdDurationMs));

      final List<AntardashaPeriod> antardashas = <AntardashaPeriod>[];
      DateTime currentAdStart = currentMdStart;

      for (int j = 0; j < 9; j++) {
        final int adLordIdx = (lordIdx + j) % 9;
        final int adYears = vimshottariYears[adLordIdx];
        final double adDurationYears = (mdYears * adYears) / vimshottariTotalYears;
        final int adDurationMs = (adDurationYears * _daysPerYear * _msPerDay).round();
        final DateTime currentAdEnd = currentAdStart.add(Duration(milliseconds: adDurationMs));

        final adPeriod = AntardashaPeriod(
          lord: nakshatraLordsHindi[adLordIdx],
          lordHindi: nakshatraLordsHindi[adLordIdx],
          startDate: currentAdStart,
          endDate: currentAdEnd,
          durationYears: adDurationYears,
        );
        antardashas.add(adPeriod);

        if ((target.isAfter(currentAdStart) || target.isAtSameMomentAs(currentAdStart)) &&
            target.isBefore(currentAdEnd)) {
          activeAd = adPeriod;
        }

        currentAdStart = currentAdEnd;
      }

      final mdPeriod = MahadashaPeriod(
        lord: nakshatraLordsHindi[lordIdx],
        lordHindi: nakshatraLordsHindi[lordIdx],
        startDate: currentMdStart,
        endDate: currentMdEnd,
        durationYears: mdYears.toDouble(),
        antardashas: antardashas,
      );
      mahadashas.add(mdPeriod);

      if ((target.isAfter(currentMdStart) || target.isAtSameMomentAs(currentMdStart)) &&
          target.isBefore(currentMdEnd)) {
        activeMd = mdPeriod;
      }

      currentMdStart = currentMdEnd;
    }

    return DashaTreeResult(
      startingLord: nakshatraLordsHindi[startingLordIndex],
      balanceYearsAtBirth: balanceYearsAtBirth,
      mahadashas: mahadashas,
      currentMahadasha: activeMd,
      currentAntardasha: activeAd,
    );
  }

  /// Splits one antardasha into its nine pratyantardashas.
  ///
  /// The order starts from the antardasha's own lord and follows the vimshottari
  /// sequence; each portion is that lord's years as a share of the antardasha.
  static List<PratyantardashaPeriod> pratyantardashas(AntardashaPeriod ad) {
    int startIdx = 0;
    for (int i = 0; i < nakshatraLordsHindi.length; i++) {
      if (nakshatraLordsHindi[i] == ad.lord) {
        startIdx = i;
        break;
      }
    }

    final int totalMs = ad.endDate.difference(ad.startDate).inMilliseconds;
    final List<PratyantardashaPeriod> out = <PratyantardashaPeriod>[];
    DateTime cursor = ad.startDate;

    for (int j = 0; j < 9; j++) {
      final int lordIdx = (startIdx + j) % 9;
      final double share = vimshottariYears[lordIdx] / vimshottariTotalYears;
      final int ms = (totalMs * share).round();
      final DateTime end = j == 8
          ? ad.endDate // the last portion absorbs the rounding remainder
          : cursor.add(Duration(milliseconds: ms));
      out.add(PratyantardashaPeriod(
        lordHindi: nakshatraLordsHindi[lordIdx],
        startDate: cursor,
        endDate: end,
        durationDays: end.difference(cursor).inMilliseconds / _msPerDay,
      ));
      cursor = end;
    }
    return out;
  }
}
