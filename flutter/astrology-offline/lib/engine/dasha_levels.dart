// Vimshottari deep levels — sukshma (4th) and pran (5th) dasha splits.
//
// Extracted from dasha.dart to keep it inside the line budget. The nine-way
// split is shared with pratyantardashas: each level divides its parent by
// the nine lords' year-shares (starting from the parent's own lord), the
// last portion absorbing the rounding remainder so parts tile exactly.

import 'constants.dart';
import 'dasha.dart';

const int _msPerDayLevels = 86400000;

/// सूक्ष्म दशा — the fourth vimshottari level (a pratyantardasha split
/// by the nine lords' shares, starting from the pratyantar's own lord).
class SukshmaPeriod {
  const SukshmaPeriod({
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

/// प्राण दशा — the fifth (finest shown) level: one sukshma split by the
/// nine lords' shares. Durations run to hours, so dates carry times here.
class PranPeriod {
  const PranPeriod({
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

  /// Splits one pratyantardasha into its nine sukshma periods (4th level),
  /// starting from the pratyantar's own lord.
  List<SukshmaPeriod> sukshmadashas(PratyantardashaPeriod pd) {
    return nineDashaParts(pd.startDate, pd.endDate, pd.lordHindi)
        .map(
          (parts) => SukshmaPeriod(
            lordHindi: parts.$1,
            startDate: parts.$2,
            endDate: parts.$3,
            durationDays: parts.$3.difference(parts.$2).inMilliseconds / _msPerDayLevels,
          ),
        )
        .toList();
  }

  /// Splits one sukshma period into its nine pran periods (5th level),
  /// starting from the sukshma's own lord.
  List<PranPeriod> prandashas(SukshmaPeriod sd) {
    return nineDashaParts(sd.startDate, sd.endDate, sd.lordHindi)
        .map(
          (parts) => PranPeriod(
            lordHindi: parts.$1,
            startDate: parts.$2,
            endDate: parts.$3,
            durationDays: parts.$3.difference(parts.$2).inMilliseconds / _msPerDayLevels,
          ),
        )
        .toList();
  }

  /// The shared nine-way split: portions in vimshottari sequence from
  /// [startLordHindi], sized by each lord's years / 120, the last portion
  /// absorbing the rounding remainder so parts tile the parent exactly.
  List<(String, DateTime, DateTime)> nineDashaParts(
    DateTime start,
    DateTime end,
    String startLordHindi,
  ) {
    int startIdx = 0;
    for (int i = 0; i < nakshatraLordsHindi.length; i++) {
      if (nakshatraLordsHindi[i] == startLordHindi) {
        startIdx = i;
        break;
      }
    }

    final int totalMs = end.difference(start).inMilliseconds;
    final List<(String, DateTime, DateTime)> out =
        <(String, DateTime, DateTime)>[];
    DateTime cursor = start;

    for (int j = 0; j < 9; j++) {
      final int lordIdx = (startIdx + j) % 9;
      final double share = vimshottariYears[lordIdx] / vimshottariTotalYears;
      final int ms = (totalMs * share).round();
      final DateTime portionEnd = j == 8
          ? end // the last portion absorbs the rounding remainder
          : cursor.add(Duration(milliseconds: ms));
      out.add((nakshatraLordsHindi[lordIdx], cursor, portionEnd));
      cursor = portionEnd;
    }
    return out;
  }
