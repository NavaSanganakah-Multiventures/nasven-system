// Vimshottari Mahadasha and Antardasha calculation engine.
// NASVEN Jyotish Offline. 100% offline pure Dart.

import 'constants.dart';
import 'dasha_levels.dart';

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
    'lord': lordHindi, 'start': startDate.toIso8601String(), 'end': endDate.toIso8601String(),
    'years': double.parse(durationYears.toStringAsFixed(4)),
  };
}

class PratyantardashaPeriod {
  const PratyantardashaPeriod({required this.lordHindi, required this.startDate, required this.endDate, required this.durationDays});
  final String lordHindi;
  final DateTime startDate, endDate;
  final double durationDays;

  bool contains(DateTime t) =>
      (t.isAfter(startDate) || t.isAtSameMomentAs(startDate)) && t.isBefore(endDate);
}

class MahadashaPeriod {
  const MahadashaPeriod({required this.lord, required this.lordHindi, required this.startDate, required this.endDate, required this.durationYears, required this.antardashas});
  final String lord, lordHindi;
  final DateTime startDate, endDate;
  final double durationYears;
  final List<AntardashaPeriod> antardashas;

  Map<String, Object?> toJson() => <String, Object?>{
    'lord': lordHindi, 'start': startDate.toIso8601String(), 'end': endDate.toIso8601String(),
    'years': durationYears, 'antardashas': antardashas.map((a) => a.toJson()).toList(),
  };
}

class DashaTreeResult {
  const DashaTreeResult({
    required this.startingLord,
    required this.balanceYearsAtBirth,
    required this.mahadashas,
    this.currentMahadasha,
    this.currentAntardasha,
    this.currentPratyantar,
    this.currentSukshma,
    this.currentPran,
    this.birthDateUtc,
    this.moonNirayanaLon,
    this.targetDateUtc,
  });

  final String startingLord;
  final double balanceYearsAtBirth;
  final List<MahadashaPeriod> mahadashas;
  final MahadashaPeriod? currentMahadasha;
  final AntardashaPeriod? currentAntardasha;
  final PratyantardashaPeriod? currentPratyantar;
  final SukshmaPeriod? currentSukshma;
  final PranPeriod? currentPran;
  final DateTime? birthDateUtc;
  final double? moonNirayanaLon;
  final DateTime? targetDateUtc;

  Map<String, Object?> toJson() => <String, Object?>{
    'starting_lord': startingLord,
    'balance_years': double.parse(balanceYearsAtBirth.toStringAsFixed(4)),
    'current_mahadasha': currentMahadasha?.lordHindi,
    'current_antardasha': currentAntardasha?.lordHindi,
    'current_pratyantar': currentPratyantar?.lordHindi,
    'current_sukshma': currentSukshma?.lordHindi,
    'current_pran': currentPran?.lordHindi,
    if (birthDateUtc case final DateTime birth) 'birth_date_utc': birth.toIso8601String(),
    if (moonNirayanaLon case final double moonLon) 'moon_nirayana_lon': moonLon,
    if (targetDateUtc case final DateTime target) 'target_date_utc': target.toIso8601String(),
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
    if (!moonNirayanaLon.isFinite) {
      throw ArgumentError.value(moonNirayanaLon, 'moonNirayanaLon', 'must be finite');
    }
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

    // Vimshottari repeats every 120 years. Build cycles until the target is
    // covered, so a nativity older than the first cycle still gets a current
    // mahadasha/antardasha instead of a silently empty chain.
    int cycle = 0;
    while (cycle == 0 || currentMdStart.isBefore(target)) {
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
      cycle++;
      if (cycle >= 8) break; // safety: ~960 years of coverage
    }

    // Deeper currents at the target instant: pratyantar inside the active
    // antardasha, then sukshma and pran inside that.
    PratyantardashaPeriod? activePd;
    SukshmaPeriod? activeSd;
    PranPeriod? activePran;
    if (activeAd != null) {
      for (final PratyantardashaPeriod pd in pratyantardashas(activeAd)) {
        if (pd.contains(target)) {
          activePd = pd;
          break;
        }
      }
    }
    if (activePd != null) {
      for (final SukshmaPeriod sd in sukshmadashas(activePd)) {
        if (sd.contains(target)) {
          activeSd = sd;
          break;
        }
      }
    }
    if (activeSd != null) {
      for (final PranPeriod pr in prandashas(activeSd)) {
        if (pr.contains(target)) {
          activePran = pr;
          break;
        }
      }
    }

    return DashaTreeResult(
      startingLord: nakshatraLordsHindi[startingLordIndex],
      balanceYearsAtBirth: balanceYearsAtBirth,
      mahadashas: mahadashas,
      currentMahadasha: activeMd,
      currentAntardasha: activeAd,
      currentPratyantar: activePd,
      currentSukshma: activeSd,
      currentPran: activePran,
      birthDateUtc: birthDateUtc,
      moonNirayanaLon: moonNirayanaLon,
      targetDateUtc: target,
    );
  }

  /// Splits one antardasha into its nine pratyantardashas.
  ///
  /// The order starts from the antardasha's own lord and follows the vimshottari
  /// sequence; each portion is that lord's years as a share of the antardasha.
  static List<PratyantardashaPeriod> pratyantardashas(AntardashaPeriod ad) {
    return nineDashaParts(ad.startDate, ad.endDate, ad.lord)
        .map(
          (parts) => PratyantardashaPeriod(
            lordHindi: parts.$1,
            startDate: parts.$2,
            endDate: parts.$3,
            durationDays: parts.$3.difference(parts.$2).inMilliseconds / _msPerDay,
          ),
        )
        .toList();
  }
}
