/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Koota Dosha Scores (Bhakoot + Nadi) with Parihara
 * Split from koota-scores.ts (Rule 12 — 250 line file limit).
 */

import { RASHI_LORDS_INDEX, PLANET_NAMES_HINDI, RASHI_NAMES_HINDI, NAKSHATRA_NAMES_HINDI } from './constants';
import { KootaResult, getGrahaMaitriScore } from './koota-scores';

export interface SiderealMoon {
  longitude: number;
  rashi: number;
  nakshatra: number;
  pada: number;
}

// 7. Bhakoot (Max 7) — with dosha parihara
export function getBhakoot(bRashi: number, gRashi: number): KootaResult {
  let dist = ((gRashi - bRashi + 12) % 12) + 1;
  if (dist === 1) dist = ((bRashi - gRashi + 12) % 12) + 1;

  const isDosha = [6, 8, 9, 5, 12, 2].includes(dist);
  let doshaType = '';
  if (dist === 6 || dist === 8) doshaType = 'षडाष्टक (6-8)';
  if (dist === 9 || dist === 5) doshaType = 'नवपंचम (9-5)';
  if (dist === 12 || dist === 2) doshaType = 'द्विर्द्वादश (12-2)';

  let score = isDosha ? 0 : 7;
  let pariharaApplied = false;
  let note = '';

  if (!isDosha) {
    note = 'भकूट कूट अत्यंत शुभ है। दोनों राशियों में अनुकूल दूरी है (पूर्ण ७ अंक)।';
  } else {
    const bLord = RASHI_LORDS_INDEX[bRashi];
    const gLord = RASHI_LORDS_INDEX[gRashi];
    const maitriScore = getGrahaMaitriScore(bLord, gLord);

    if (bLord === gLord) {
      score = 7;
      pariharaApplied = true;
      note = `अशुभ ${doshaType} भकूट होने के बावजूद, दोनों राशियों के स्वामी एक ही ग्रह (${PLANET_NAMES_HINDI[bLord]}) होने के कारण भकूट दोष का पूर्ण परिहार (Cancellation) हो गया है। अतः पूरे ७ अंक प्राप्त हुए।`;
    } else if (maitriScore >= 4) {
      score = 7;
      pariharaApplied = true;
      note = `अशुभ ${doshaType} भकूट होने के बावजूद, राशि स्वामियों (${PLANET_NAMES_HINDI[bLord]} व ${PLANET_NAMES_HINDI[gLord]}) में गहरी मित्रता होने के कारण भकूट दोष का परिहार (Cancellation) हो गया है। पूरे ७ अंक।`;
    } else {
      note = `भकूट अशुभ ${doshaType} दूरी पर है और राशि स्वामियों में मित्रता न होने के कारण यह एक प्रबल भकूट दोष है। ० अंक।`;
    }
  }

  return { score, max: 7, hasDosha: isDosha && !pariharaApplied, pariharaApplied, note };
}

// 8. Nadi (Max 8) — with dosha parihara
export function getNadi(bMoon: SiderealMoon, gMoon: SiderealMoon): KootaResult {
  const nadiMap = [0, 1, 2, 2, 1, 0, 0, 1, 2, 0, 1, 2, 2, 1, 0, 0, 1, 2, 0, 1, 2, 2, 1, 0, 0, 1, 2];
  const bNadi = nadiMap[bMoon.nakshatra];
  const gNadi = nadiMap[gMoon.nakshatra];

  const isSameNadi = bNadi === gNadi;
  let score = isSameNadi ? 0 : 8;
  let pariharaApplied = false;
  let note = '';

  if (!isSameNadi) {
    note = 'नाड़ी भिन्न है, अतः यह अत्यंत शुभ है (पूर्ण ८ अंक)। संतान और स्वास्थ्य के लिए उत्तम।';
  } else if (bMoon.nakshatra === gMoon.nakshatra && bMoon.pada !== gMoon.pada) {
    score = 8;
    pariharaApplied = true;
    note = `एक ही नाड़ी होने के बावजूद, दोनों का नक्षत्र समान (${NAKSHATRA_NAMES_HINDI[bMoon.nakshatra]}) परंतु चरण भिन्न होने के कारण नाड़ी दोष का पूर्ण परिहार (Cancellation) हो गया है। पूरे ८ अंक।`;
  } else if (bMoon.rashi === gMoon.rashi && bMoon.nakshatra !== gMoon.nakshatra) {
    score = 8;
    pariharaApplied = true;
    note = `एक ही नाड़ी होने के बावजूद, दोनों की राशि समान (${RASHI_NAMES_HINDI[bMoon.rashi]}) परंतु नक्षत्र भिन्न होने के कारण नाड़ी दोष का परिहार (Cancellation) हो गया है। पूर्ण ८ अंक।`;
  } else {
    note =
      'दोनों की नाड़ी एक समान है, जो महा नाड़ी दोष (० अंक) उत्पन्न करता है। यह स्वास्थ्य और आनुवंशिक दृष्टि से हानिकारक माना जाता है, तथा इसका कोई परिहार लागू नहीं हो रहा है।';
  }

  return { score, max: 8, hasDosha: isSameNadi && !pariharaApplied, pariharaApplied, note };
}