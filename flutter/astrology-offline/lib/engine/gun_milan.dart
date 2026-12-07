// अष्टकूट गुण मिलान — the 36-point match between two charts.
//
// Every koota states the rule it applied, so a jyotishi can argue with the
// number instead of trusting a black box. The tables live in
// `gun_milan_tables.dart`; the edge cases are pinned in
// `test/gun_milan_test.dart`.

import 'constants.dart';
import 'ephemeris.dart';
import 'mangal_dosha.dart';

part 'gun_milan_tables.dart';

class KootaScore {
  const KootaScore({
    required this.name,
    required this.got,
    required this.max,
    required this.detail,
  });

  final String name;
  final int got;
  final int max;
  final String detail;
}

class GunMilanResult {
  const GunMilanResult({
    required this.kootas,
    required this.total,
    required this.maxTotal,
    required this.verdict,
    required this.mangalDoshaBoy,
    required this.mangalDoshaGirl,
    this.mangalBoyDetail = '',
    this.mangalGirlDetail = '',
  });

  final List<KootaScore> kootas;
  final int total;
  final int maxTotal;
  final String verdict;
  final bool mangalDoshaBoy;
  final bool mangalDoshaGirl;

  /// Why (or why not): hit houses, house-sign exceptions and the
  /// cancellations (parihara) that removed the dosha. Empty = no hits.
  final String mangalBoyDetail;
  final String mangalGirlDetail;
}

enum _Relation { friend, neutral, enemy }


class GunMilanEngine {
  const GunMilanEngine._();

  static GunMilanResult calculate({
    required PlanetPosition boyMoon,
    required PlanetPosition girlMoon,
    required PlanetPosition boyMars,
    required PlanetPosition girlMars,
    PlanetPosition? boyLagna,
    PlanetPosition? girlLagna,
    PlanetPosition? boyVenus,
    PlanetPosition? girlVenus,
    PlanetPosition? boyJupiter,
    PlanetPosition? girlJupiter,
  }) {
    final List<KootaScore> kootas = <KootaScore>[];

    // 1. वर्ण (1)
    final int boyVarna = _varnaByRashi[boyMoon.rashi - 1];
    final int girlVarna = _varnaByRashi[girlMoon.rashi - 1];
    kootas.add(KootaScore(
      name: 'वर्ण',
      got: boyVarna <= girlVarna ? 1 : 0,
      max: 1,
      detail: 'वर: ${_varnaName[boyVarna]} · वधू: ${_varnaName[girlVarna]}',
    ));

    // 2. वश्य (2) — half-sign refined for Dhanu/Makara by Moon degree.
    final int boyVashya = _vashyaClass(boyMoon);
    final int girlVashya = _vashyaClass(girlMoon);
    kootas.add(KootaScore(
      name: 'वश्य',
      got: _vashyaScore(boyVashya, girlVashya),
      max: 2,
      detail: 'वर: ${_vashyaName[boyVashya]} · वधू: ${_vashyaName[girlVashya]}',
    ));

    // 3. तारा (3) — 1 जन्म, 3 विपत, 5 प्रत्यरि, 7 वध are inauspicious.
    final int girlToBoy = _taraRemainder(girlMoon.nakshatra, boyMoon.nakshatra);
    final int boyToGirl = _taraRemainder(boyMoon.nakshatra, girlMoon.nakshatra);
    final bool girlToBoyGood = _taraGood(girlToBoy);
    final bool boyToGirlGood = _taraGood(boyToGirl);
    kootas.add(KootaScore(
      name: 'तारा',
      got: girlToBoyGood && boyToGirlGood
          ? 3
          : (girlToBoyGood || boyToGirlGood ? 1 : 0),
      max: 3,
      detail: 'वधू→वर ${girlToBoyGood ? 'शुभ' : 'अशुभ'} · '
          'वर→वधू ${boyToGirlGood ? 'शुभ' : 'अशुभ'}',
    ));

    // 4. योनि (4)
    final int boyYoni = _yoniOfNakshatra[boyMoon.nakshatra - 1];
    final int girlYoni = _yoniOfNakshatra[girlMoon.nakshatra - 1];
    kootas.add(KootaScore(
      name: 'योनि',
      got: _yoniMatrix[boyYoni][girlYoni],
      max: 4,
      detail: 'वर: ${_yoniName[boyYoni]} · वधू: ${_yoniName[girlYoni]}',
    ));

    // 5. ग्रह मैत्री (5)
    final String boyLord = rashiLordsHindi[boyMoon.rashi - 1];
    final String girlLord = rashiLordsHindi[girlMoon.rashi - 1];
    final int maitriGot = _maitriScore(boyLord, girlLord);
    kootas.add(KootaScore(
      name: 'ग्रह मैत्री',
      got: maitriGot,
      max: 5,
      detail: 'वर: $boyLord (${_relationLabel(_relation(boyLord, girlLord))}) · '
          'वधू: $girlLord (${_relationLabel(_relation(girlLord, boyLord))})',
    ));

    // 6. गण (6)
    final int boyGana = _ganaOfNakshatra[boyMoon.nakshatra - 1];
    final int girlGana = _ganaOfNakshatra[girlMoon.nakshatra - 1];
    // Deva/Manushya/Rakshasa: same gana 6; Deva–Manushya 5;
    // Manushya–Rakshasa 1 (was missing — a whole point lost on such pairs);
    // Deva–Rakshasa 0. Some texts score a few of these cells asymmetrically
    // (groom-Deva with bride-Manushya at 6, Deva–Rakshasa at 1); the
    // symmetric textbook table is used here and flagged for review.
    const List<List<int>> ganaTable = <List<int>>[
      <int>[6, 5, 0],
      <int>[5, 6, 1],
      <int>[0, 1, 6],
    ];
    final int ganaScore = ganaTable[boyGana][girlGana];
    // Points stay raw; a low gana with mutual-friend sign lords is noted
    // as parihara (dosha-bhanga), the way printed tables annotate it.
    final String ganaNote =
        (ganaScore <= 1 && maitriGot == 5)
            ? ' · भंग: राशि-स्वामी परस्पर मित्र'
            : '';
    kootas.add(KootaScore(
      name: 'गण',
      got: ganaScore,
      max: 6,
      detail: 'वर: ${_ganaName[boyGana]} · वधू: ${_ganaName[girlGana]}$ganaNote',
    ));

    // 7. भकूट (7) — 2/12, 5/9 and 6/8 are the dosha pairs.
    int gap = (boyMoon.rashi - girlMoon.rashi) % 12;
    if (gap < 0) gap += 12;
    gap += 1;
    final bool bhakootDosha =
        gap == 2 || gap == 5 || gap == 6 || gap == 8 || gap == 9 || gap == 12;
    // Parihara notes (points unchanged): same sign-lord, or sign lords who
    // are mutual friends, are the classical bhakoot cancellations.
    String bhakootDetail = bhakootDosha
        ? 'राशि दूरी $gap — भकूट दोष'
        : 'राशि दूरी $gap — दोष नहीं';
    if (bhakootDosha && boyLord == girlLord) {
      bhakootDetail += ' · भंग: राशि-स्वामी एक ($boyLord)';
    } else if (bhakootDosha && maitriGot == 5) {
      bhakootDetail += ' · भंग: राशि-स्वामी परस्पर मित्र';
    }
    kootas.add(KootaScore(
      name: 'भकूट',
      got: bhakootDosha ? 0 : 7,
      max: 7,
      detail: bhakootDetail,
    ));

    // 8. नाड़ी (8)
    final int boyNadi = _nadiOfNakshatra[boyMoon.nakshatra - 1];
    final int girlNadi = _nadiOfNakshatra[girlMoon.nakshatra - 1];
    // Parihara notes (points unchanged): same nadi with one of Moon-sign /
    // nakshatra shared-but-not-both is the classical nadi cancellation;
    // mutual-friend sign lords soften it.
    String nadiDetail;
    if (boyNadi == girlNadi) {
      nadiDetail = 'दोनों ${_nadiName[boyNadi]} नाड़ी — नाड़ी दोष';
      if (boyMoon.rashi == girlMoon.rashi &&
          boyMoon.nakshatra != girlMoon.nakshatra) {
        nadiDetail += ' · भंग: राशि समान, नक्षत्र भिन्न';
      } else if (boyMoon.nakshatra == girlMoon.nakshatra &&
          boyMoon.rashi != girlMoon.rashi) {
        nadiDetail += ' · भंग: नक्षत्र समान, राशि भिन्न';
      } else if (boyLord != girlLord && maitriGot == 5) {
        nadiDetail += ' · बाधा कम: राशि-स्वामी परस्पर मित्र';
      }
    } else {
      nadiDetail =
          'वर: ${_nadiName[boyNadi]} · वधू: ${_nadiName[girlNadi]}';
    }
    kootas.add(KootaScore(
      name: 'नाड़ी',
      got: boyNadi == girlNadi ? 0 : 8,
      max: 8,
      detail: nadiDetail,
    ));

    final int total = kootas.fold(0, (int a, KootaScore k) => a + k.got);
    final String verdict = total >= 28
        ? 'उत्तम मिलान'
        : (total >= 18
            ? 'शुभ मिलान'
            : (total >= 12 ? 'सामान्य — विचार करें' : 'कम मिलान'));

    // Mangal: hits, house-sign exceptions and cancellations per chart,
    // then the mutual rule — if both are net manglik, both are cancelled.
    MangalVerdict boyMangal = MangalDosha.analyse(
      moon: boyMoon,
      mars: boyMars,
      lagna: boyLagna,
      venus: boyVenus,
      jupiter: boyJupiter,
    );
    MangalVerdict girlMangal = MangalDosha.analyse(
      moon: girlMoon,
      mars: girlMars,
      lagna: girlLagna,
      venus: girlVenus,
      jupiter: girlJupiter,
    );
    if (boyMangal.present && girlMangal.present) {
      boyMangal = MangalVerdict(
        present: false,
        detail: '${boyMangal.detail} · परस्पर मंगलिक — भंग',
      );
      girlMangal = MangalVerdict(
        present: false,
        detail: '${girlMangal.detail} · परस्पर मंगलिक — भंग',
      );
    }

    return GunMilanResult(
      kootas: kootas,
      total: total,
      maxTotal: 36,
      verdict: verdict,
      mangalDoshaBoy: boyMangal.present,
      mangalDoshaGirl: girlMangal.present,
      mangalBoyDetail: boyMangal.detail,
      mangalGirlDetail: girlMangal.detail,
    );
  }

  /// Degree-refined vashya class: Sagittarius splits manava (first half) /
  /// chatushpada (second), Capricorn chatushpada / jalachara — the classical
  /// half-sign rule, using the Moon's degree inside its sign.
  static int _vashyaClass(PlanetPosition moon) {
    final int idx = moon.rashi - 1;
    if (idx == 8) return moon.degreeInRashi < 15 ? 1 : 0; // Dhanu
    if (idx == 9) return moon.degreeInRashi < 15 ? 0 : 2; // Makara
    return _vashyaGroup[idx];
  }

  static int _vashyaScore(int boy, int girl) {
    if (boy == girl) return 2;
    if (boy == 1 && (girl == 0 || girl == 2)) return 1;
    if (girl == 1 && (boy == 0 || boy == 2)) return 1;
    return 0;
  }

  /// Inclusive count from [fromNak] to [toNak], reduced to 1..9.
  static int _taraRemainder(int fromNak, int toNak) {
    int count = (toNak - fromNak) % 27;
    if (count < 0) count += 27;
    count += 1;
    final int rem = count % 9;
    return rem == 0 ? 9 : rem;
  }

  static bool _taraGood(int remainder) =>
      remainder != 1 && remainder != 3 && remainder != 5 && remainder != 7;

  static _Relation _relation(String from, String to) {
    if (from == to) return _Relation.friend;
    if ((_friends[from] ?? const <String>[]).contains(to)) {
      return _Relation.friend;
    }
    if ((_enemies[from] ?? const <String>[]).contains(to)) {
      return _Relation.enemy;
    }
    return _Relation.neutral;
  }

  static String _relationLabel(_Relation relation) => switch (relation) {
        _Relation.friend => 'मित्र',
        _Relation.neutral => 'सम',
        _Relation.enemy => 'शत्रु',
      };

  static int _maitriScore(String boyLord, String girlLord) {
    if (boyLord == girlLord) return 5;
    final _Relation boySees = _relation(boyLord, girlLord);
    final _Relation girlSees = _relation(girlLord, boyLord);
    if (boySees == _Relation.friend && girlSees == _Relation.friend) return 5;
    if (boySees == _Relation.neutral && girlSees == _Relation.neutral) return 3;
    if (boySees == _Relation.enemy && girlSees == _Relation.enemy) return 0;
    if (boySees == _Relation.enemy || girlSees == _Relation.enemy) return 1;
    return 4;
  }

  /// Varna (0 ब्राह्मण … 3 शूद्र) for a moon-sign, 1..12. Public for tests.
  static String varnaName(int rashi) {
    if (rashi < 1 || rashi > 12) return '—';
    return _varnaName[_varnaByRashi[rashi - 1]];
  }

  /// Gana of a nakshatra, 1..27. Public for tests.
  static String ganaNameForNakshatra(int nakshatra) {
    if (nakshatra < 1 || nakshatra > 27) return '—';
    return _ganaName[_ganaOfNakshatra[nakshatra - 1]];
  }

  /// Yoni of a nakshatra, 1..27. Public for tests.
  static String yoniNameForNakshatra(int nakshatra) {
    if (nakshatra < 1 || nakshatra > 27) return '—';
    return _yoniName[_yoniOfNakshatra[nakshatra - 1]];
  }

  static String nakshatraNameEn(int nakshatra) =>
      (nakshatra >= 1 && nakshatra <= 27)
          ? _nakshatraNamesEn[nakshatra - 1]
          : '—';

  static String nakshatraHindi(int nakshatra) =>
      (nakshatra >= 1 && nakshatra <= 27)
          ? nakshatraNamesHindi[nakshatra - 1]
          : '—';
}
