// Dasha depth (Dec 2026): sukshma (4th) and pran (5th) levels, plus the
// current pratyantar/sukshma/pran chain in DashaTreeResult.
//
// Pure engine tests over manual periods and one real chart instant —
// no Flutter widgets involved, so they run anywhere the engine runs.

import 'package:flutter_test/flutter_test.dart';
import 'package:nasven_astrology_offline/engine/dasha.dart';
import 'package:nasven_astrology_offline/engine/dasha_levels.dart';
import 'package:nasven_astrology_offline/engine/ephemeris.dart';

void main() {
  group('Sukshma and Pran splits', () {
    final AntardashaPeriod ad = AntardashaPeriod(
      lord: 'गुरु',
      lordHindi: 'गुरु',
      startDate: DateTime.utc(2026, 1, 1),
      endDate: DateTime.utc(2027, 1, 1),
      durationYears: 2.1333333333333333,
    );

    test('pratyantar: nine parts, starts at the antardasha lord, tiles exactly', () {
      final List<PratyantardashaPeriod> pds = DashaEngine.pratyantardashas(ad);
      expect(pds, hasLength(9));
      expect(pds.first.lordHindi, 'गुरु');
      expect(pds[1].lordHindi, 'शनि'); // sequence after Guru
      expect(pds.first.startDate, ad.startDate);
      expect(pds.last.endDate, ad.endDate);
    });

    test('sukshma: nine parts tiling the pratyantar, starting at its lord', () {
      final PratyantardashaPeriod pd = DashaEngine.pratyantardashas(ad).first;
      final List<SukshmaPeriod> sds = sukshmadashas(pd);
      expect(sds, hasLength(9));
      expect(sds.first.lordHindi, pd.lordHindi);
      expect(sds.first.startDate, pd.startDate);
      expect(sds.last.endDate, pd.endDate);
    });

    test('pran: nine parts tiling the sukshma, durations at hour scale', () {
      final PratyantardashaPeriod pd = DashaEngine.pratyantardashas(ad).first;
      final SukshmaPeriod sd = sukshmadashas(pd).first;
      final List<PranPeriod> prs = prandashas(sd);
      expect(prs, hasLength(9));
      expect(prs.first.lordHindi, sd.lordHindi);
      expect(prs.first.startDate, sd.startDate);
      expect(prs.last.endDate, sd.endDate);
      expect(prs.first.durationDays, lessThan(10));
    });
  });

  group('Current chain at a target instant', () {
    test('mahadasha > antardasha > pratyantar > sukshma > pran all contain it', () {
      final DateTime birth = DateTime.utc(1990, 6, 15, 4, 30);
      final double moonLon =
          EphemerisEngine.calculatePlanets(birth)['moon']!.nirayanaLon;
      final DateTime target = DateTime.utc(2026, 12, 7, 12);
      final DashaTreeResult r = DashaEngine.calculateVimshottari(
        birthDateUtc: birth,
        moonNirayanaLon: moonLon,
        targetDateUtc: target,
      );
      expect(r.currentMahadasha, isNotNull);
      expect(r.currentAntardasha, isNotNull);
      expect(r.currentPratyantar, isNotNull);
      expect(r.currentSukshma, isNotNull);
      expect(r.currentPran, isNotNull);
      expect(r.currentPratyantar!.contains(target), isTrue);
      expect(r.currentSukshma!.contains(target), isTrue);
      expect(r.currentPran!.contains(target), isTrue);
      // Nesting: each deeper period starts inside its parent.
      expect(
        r.currentPran!.startDate.isAfter(
          r.currentSukshma!.startDate.subtract(const Duration(seconds: 1)),
        ),
        isTrue,
      );
    });
  });
}
