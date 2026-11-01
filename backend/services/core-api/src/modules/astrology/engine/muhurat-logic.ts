/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Vivah Muhurat Shuddhi Checks
 * Ported from astrology-api reference: functions/utils/muhuratLogic.js
 */

const TITHI_NAMES = [
  'प्रतिपदा', 'द्वितीया', 'तृतीया', 'चतुर्थी', 'पंचमी', 'षष्ठी', 'सप्तमी', 'अष्टमी', 'नवमी', 'दशमी',
  'एकादशी', 'द्वादशी', 'त्रयोदशी', 'चतुर्दशी', 'पूर्णिमा', 'प्रतिपदा', 'द्वितीया', 'तृतीया', 'चतुर्थी',
  'पंचमी', 'षष्ठी', 'सप्तमी', 'अष्टमी', 'नवमी', 'दशमी', 'एकादशी', 'द्वादशी', 'त्रयोदशी', 'चतुर्दशी', 'अमावस्या',
];

const NAKSHATRA_NAMES = [
  'अश्विनी', 'भरणी', 'कृत्तिका', 'रोहिणी', 'मृगशिरा', 'आर्द्रा', 'पुनर्वसु', 'पुष्य', 'आश्लेषा',
  'मघा', 'पूर्वा फाल्गुनी', 'उत्तरा फाल्गुनी', 'हस्त', 'चित्रा', 'स्वाति', 'विशाखा', 'अनुराधा', 'ज्येष्ठा',
  'मूल', 'पूर्वाषाढ़ा', 'उत्तराषाढ़ा', 'श्रवण', 'धनिष्ठा', 'शतभिषा', 'पूर्वा भाद्रपद', 'उत्तरा भाद्रपद', 'रेवती',
];

const SHUBH_NAKSHATRAS = [4, 5, 10, 12, 13, 15, 19, 21, 26, 27, 17];
const RIKTA_TITHIS = [4, 9, 14, 19, 24, 29];
const BHADRA_KARANAS = [8, 15, 22, 29, 36, 43, 50, 57];

function angularDiff(sun: number, moon: number): number {
  let diff = moon - sun;
  if (diff < 0) diff += 360;
  return diff;
}

// 1. Kharmas / Malmas: Sun in Sagittarius (9) or Pisces (12)
export function checkKharmas(sunNirayana: number): { isKharmas: boolean; reason: string } {
  const sunRashi = Math.floor(sunNirayana / 30) + 1;
  if (sunRashi === 9 || sunRashi === 12) {
    return { isKharmas: true, reason: `सूर्य ${sunRashi === 9 ? 'धनु' : 'मीन'} राशि (खरमास) में है` };
  }
  return { isKharmas: false, reason: 'सूर्य गोचर शुभ है' };
}

// 2. Jupiter / Venus combustion (अस्त)
export function checkCombustion(
  sunNirayana: number,
  jupNirayana: number,
  venNirayana: number
): { isAst: boolean; reason: string } {
  let diffJup = Math.abs(sunNirayana - jupNirayana);
  if (diffJup > 180) diffJup = 360 - diffJup;
  let diffVen = Math.abs(sunNirayana - venNirayana);
  if (diffVen > 180) diffVen = 360 - diffVen;

  const isJupAst = diffJup < 11;
  const isVenAst = diffVen < 10;

  const reasons: string[] = [];
  if (isJupAst) reasons.push('गुरु अस्त है');
  if (isVenAst) reasons.push('शुक्र अस्त है');

  return {
    isAst: isJupAst || isVenAst,
    reason: reasons.length > 0 ? reasons.join(' और ') : 'गुरु और शुक्र उदित हैं',
  };
}

// 3. Shubh Nakshatra check
export function checkNakshatra(moonNirayana: number): {
  isShubh: boolean;
  nakshatraName: string;
  reason: string;
} {
  const nakshatraIndex = Math.floor(moonNirayana / (360 / 27)) + 1;
  const isShubh = SHUBH_NAKSHATRAS.includes(nakshatraIndex);
  return {
    isShubh,
    nakshatraName: NAKSHATRA_NAMES[nakshatraIndex - 1],
    reason: isShubh ? 'विवाह के लिए शुभ नक्षत्र है' : 'विवाह के लिए त्याज्य नक्षत्र है',
  };
}

// 4. Tithi check (Rikta and Amavasya forbidden)
export function checkTithi(
  sunNirayana: number,
  moonNirayana: number
): { isShubh: boolean; tithiName: string; reason: string } {
  const tithiIndex = Math.floor(angularDiff(sunNirayana, moonNirayana) / 12) + 1;

  let isShubh = true;
  let reason = 'शुभ तिथि';
  if (RIKTA_TITHIS.includes(tithiIndex)) {
    isShubh = false;
    reason = 'रिक्ता तिथि वर्जित है';
  } else if (tithiIndex === 30) {
    isShubh = false;
    reason = 'अमावस्या तिथि वर्जित है';
  }

  return { isShubh, tithiName: TITHI_NAMES[tithiIndex - 1], reason };
}

// 5. Bhadra (Vishti Karana) check
export function checkBhadra(
  sunNirayana: number,
  moonNirayana: number
): { isBhadra: boolean; reason: string } {
  const karanaIndex = Math.floor(angularDiff(sunNirayana, moonNirayana) / 6) + 1;
  const isBhadra = BHADRA_KARANAS.includes(karanaIndex);
  return {
    isBhadra,
    reason: isBhadra ? 'भद्रा (विष्टि करण) काल है, विवाह वर्जित' : 'भद्रा नहीं है',
  };
}

// 6. Tribal Shuddhi (Sun / Jupiter / Moon gochar strength)
export function checkTribalShuddhi(
  boyRashi: number,
  girlRashi: number,
  sunRashiGochara: number,
  jupRashiGochara: number,
  moonRashiGochara: number
): {
  score: number;
  isBoyMoonShubh: boolean;
  isGirlMoonShubh: boolean;
  details: string[];
} {
  const countRashi = (from: number, to: number) => {
    let count = to - from + 1;
    if (count <= 0) count += 12;
    return count;
  };

  const boySunBal = countRashi(boyRashi, sunRashiGochara);
  const isBoySunShubh = [3, 6, 10, 11].includes(boySunBal);

  const girlJupBal = countRashi(girlRashi, jupRashiGochara);
  const isGirlJupShubh = [2, 5, 7, 9, 11].includes(girlJupBal);

  const boyMoonBal = countRashi(boyRashi, moonRashiGochara);
  const isBoyMoonShubh = ![4, 8, 12].includes(boyMoonBal);

  const girlMoonBal = countRashi(girlRashi, moonRashiGochara);
  const isGirlMoonShubh = ![4, 8, 12].includes(girlMoonBal);

  let score = 0;
  const details: string[] = [];

  if (isBoySunShubh) {
    score += 20;
    details.push('वर का सूर्य बल उत्तम है');
  } else {
    details.push('वर का सूर्य बल कमजोर है');
  }
  if (isGirlJupShubh) {
    score += 30;
    details.push('कन्या का गुरु बल उत्तम है');
  } else {
    details.push('कन्या का गुरु बल कमजोर है');
  }
  if (isBoyMoonShubh) {
    score += 10;
    details.push('वर का चंद्र बल शुभ है');
  } else {
    details.push('वर का चंद्र बल अशुभ (4/8/12) है');
  }
  if (isGirlMoonShubh) {
    score += 10;
    details.push('कन्या का चंद्र बल शुभ है');
  } else {
    details.push('कन्या का चंद्र बल अशुभ (4/8/12) है');
  }

  return { score, isBoyMoonShubh, isGirlMoonShubh, details };
}