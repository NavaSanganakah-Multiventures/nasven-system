/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Ashtakoot Koota Scoring Functions
 * Ported from astrology-api reference: functions/utils/matchmakingLogic.js
 */

import { RASHI_LORDS_INDEX, PLANET_NAMES_HINDI, RASHI_NAMES_HINDI, NAKSHATRA_NAMES_HINDI } from './constants';

export interface KootaResult {
  score: number;
  max: number;
  hasDosha: boolean;
  pariharaApplied: boolean;
  note: string;
}

// Graha Maitri Points Matrix (0-6). Rows: Boy's Lord, Cols: Girl's Lord.
const GRAHA_MAITRI_MATRIX: number[][] = [
  [5.0, 5.0, 5.0, 4.0, 5.0, 0.0, 0.0], // Sun
  [5.0, 5.0, 4.0, 1.0, 4.0, 0.5, 0.5], // Moon
  [5.0, 4.0, 5.0, 0.5, 5.0, 3.0, 0.5], // Mars
  [4.0, 1.0, 0.5, 5.0, 0.5, 5.0, 4.0], // Mercury (Jupiter->Mercury Enemy, Mercury->Jupiter Neutral = 0.5)
  [5.0, 4.0, 5.0, 0.5, 5.0, 0.5, 3.0], // Jupiter
  [0.0, 0.5, 3.0, 5.0, 0.5, 5.0, 5.0], // Venus
  [0.0, 0.5, 0.5, 4.0, 3.0, 5.0, 5.0], // Saturn
];

export function getGrahaMaitriScore(bLord: number, gLord: number): number {
  return GRAHA_MAITRI_MATRIX[bLord][gLord];
}

// 1. Varna (Max 1)
export function getVarna(bRashi: number, gRashi: number): KootaResult {
  const varnaMap: Record<number, number> = {
    0: 1, 4: 1, 8: 1, // Kshatriya (1)
    1: 2, 5: 2, 9: 2, // Vaishya (2)
    2: 3, 6: 3, 10: 3, // Shudra (3)
    3: 0, 7: 0, 11: 0, // Brahmin (0 - Highest)
  };
  const score = varnaMap[bRashi] <= varnaMap[gRashi] ? 1 : 0;
  return {
    score,
    max: 1,
    hasDosha: false,
    pariharaApplied: false,
    note:
      score === 1
        ? 'लड़के का वर्ण लड़की के वर्ण के समान या उच्च है, अतः यह शुभ है।'
        : 'लड़के का वर्ण लड़की के वर्ण से निम्न है, अतः १ अंक प्राप्त नहीं हुआ।',
  };
}

// 2. Vashya (Max 2)
export function getVashya(bRashi: number, gRashi: number): KootaResult {
  const vashyaMap: Record<number, number> = {
    0: 0, 1: 0, 8: 0,
    2: 1, 5: 1, 6: 1, 10: 1,
    3: 2, 9: 2, 11: 2,
    4: 3,
    7: 4,
  };
  const b = vashyaMap[bRashi];
  const g = vashyaMap[gRashi];

  let score = 0;
  if (b === g) score = 2;
  else if ((b === 1 && g === 2) || (b === 2 && g === 1)) score = 1;
  else if ((b === 1 && g === 0) || (b === 0 && g === 1)) score = 1;
  else if ((b === 3 && g === 4) || (b === 4 && g === 3)) score = 1;

  return {
    score,
    max: 2,
    hasDosha: false,
    pariharaApplied: false,
    note:
      score === 2
        ? 'दोनों की वश्य योनि समान है, उत्तम स्नेह व आकर्षण रहेगा।'
        : score === 1
          ? 'वश्य योनि में आंशिक मित्रता है।'
          : 'वश्य योनि में स्वाभाविक शत्रुता होने के कारण ० अंक प्राप्त हुए हैं।',
  };
}

// 3. Tara (Max 3)
export function getTara(bNak: number, gNak: number): KootaResult {
  const d1 = ((gNak - bNak + 27) % 27) + 1;
  const d2 = ((bNak - gNak + 27) % 27) + 1;
  const bTara = d1 % 9 || 9;
  const gTara = d2 % 9 || 9;

  const isBad = (t: number) => [3, 5, 7].includes(t);

  let score = 0;
  if (!isBad(bTara) && !isBad(gTara)) score = 3;
  else if (isBad(bTara) && isBad(gTara)) score = 0;
  else score = 1.5;

  return {
    score,
    max: 3,
    hasDosha: false,
    pariharaApplied: false,
    note:
      score === 3
        ? 'तारा कूट अत्यंत शुभ है, दोनों का तारा बल अनुकूल है।'
        : score === 1.5
          ? 'एक का तारा बल शुभ है, जबकि दूसरे का अशुभ। मध्यम फलदायक।'
          : 'दोनों का तारा बल अशुभ (विपत, प्रत्यरी या वध) है। यह तारा दोष है।',
  };
}

// 4. Yoni (Max 4)
export function getYoni(bNak: number, gNak: number): KootaResult {
  // Revati (index 26) is Elephant (1 / Gaja), paired with Bharani (index 1); enemy is Lion (13)
  const yoniMap = [0, 1, 2, 3, 3, 4, 5, 2, 5, 6, 6, 7, 8, 9, 8, 9, 10, 10, 4, 11, 12, 11, 13, 0, 13, 7, 1];
  const enemyPairs: number[][] = [
    [0, 8], [1, 13], [2, 11], [3, 12], [4, 10], [5, 6], [7, 9],
  ];

  const bYoni = yoniMap[bNak];
  const gYoni = yoniMap[gNak];
  const isEnemy = enemyPairs.some(
    (pair) => (pair[0] === bYoni && pair[1] === gYoni) || (pair[1] === bYoni && pair[0] === gYoni)
  );
  const score = isEnemy ? 0 : bYoni === gYoni ? 4 : 2;

  return {
    score,
    max: 4,
    hasDosha: score === 0,
    pariharaApplied: false,
    note:
      score === 4
        ? 'योनि कूट उत्तम है (समान योनि), शारीरिक व मानसिक तालमेल बेहतरीन रहेगा।'
        : score === 2
          ? 'योनियों में सामान्य मित्रता/समभाव है।'
          : 'योनियों में स्वाभाविक एवं तीव्र शत्रुता है (जैसे गाय-व्याघ्र, सर्प-नेवला)। यह योनि दोष उत्पन्न करता है।',
  };
}

// 5. Graha Maitri (Max 5)
export function getGrahaMaitri(bRashi: number, gRashi: number): KootaResult {
  const bLord = RASHI_LORDS_INDEX[bRashi];
  const gLord = RASHI_LORDS_INDEX[gRashi];
  const score = getGrahaMaitriScore(bLord, gLord);

  return {
    score,
    max: 5,
    hasDosha: score <= 1,
    pariharaApplied: false,
    note:
      score >= 4
        ? `राशि स्वामियों (${PLANET_NAMES_HINDI[bLord]} और ${PLANET_NAMES_HINDI[gLord]}) में गहरी मित्रता है। वैचारिक तालमेल उत्कृष्ट रहेगा।`
        : score > 1
          ? `राशि स्वामियों में समभाव (तटस्थता) है।`
          : `राशि स्वामियों (${PLANET_NAMES_HINDI[bLord]} और ${PLANET_NAMES_HINDI[gLord]}) में प्रबल शत्रुता है, जो वैचारिक मतभेद का कारण बन सकती है।`,
  };
}

// 6. Gana (Max 6)
export function getGana(bNak: number, gNak: number): KootaResult {
  const ganaMap = [0, 1, 2, 1, 0, 1, 0, 0, 2, 2, 1, 1, 0, 2, 0, 2, 0, 2, 2, 1, 1, 0, 2, 2, 1, 1, 0];
  const bGana = ganaMap[bNak];
  const gGana = ganaMap[gNak];

  let score = 0;
  if (bGana === gGana) score = 6;
  else if ((bGana === 0 && gGana === 1) || (bGana === 1 && gGana === 0)) score = 5;
  else if ((bGana === 2 && gGana === 0) || (bGana === 0 && gGana === 2)) score = 1;

  return {
    score,
    max: 6,
    hasDosha: score === 0,
    pariharaApplied: false,
    note:
      score >= 5
        ? 'गण अनुकूल है, स्वभाव में उत्तम सामंजस्य रहेगा।'
        : score === 1
          ? 'देव और राक्षस गण का मिलान है, आंशिक अनुकूलता।'
          : 'मनुष्य और राक्षस गण का मिलान है, जो कि महा गण दोष (० अंक) उत्पन्न करता है। स्वभाव में तीव्र विरोध रहेगा।',
  };
}