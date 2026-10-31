/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Name → Rashi (Avakahada Chakra / Namakshar)
 * Ported from astrology-api reference: functions/utils/nameToRashi.js
 */

export interface NameRashiResult {
  rashiNum: number;
  rashiName: string;
}

const RASHI_MAP: Record<string, NameRashiResult> = {
  // Aries (मेष)
  a: { rashiNum: 1, rashiName: 'मेष' },
  l: { rashiNum: 1, rashiName: 'मेष' },
  अ: { rashiNum: 1, rashiName: 'मेष' },
  ल: { rashiNum: 1, rashiName: 'मेष' },
  च: { rashiNum: 1, rashiName: 'मेष' },
  // Taurus (वृषभ)
  i: { rashiNum: 2, rashiName: 'वृषभ' },
  u: { rashiNum: 2, rashiName: 'वृषभ' },
  v: { rashiNum: 2, rashiName: 'वृषभ' },
  w: { rashiNum: 2, rashiName: 'वृषभ' },
  इ: { rashiNum: 2, rashiName: 'वृषभ' },
  उ: { rashiNum: 2, rashiName: 'वृषभ' },
  व: { rashiNum: 2, rashiName: 'वृषभ' },
  // Gemini (मिथुन)
  k: { rashiNum: 3, rashiName: 'मिथुन' },
  g: { rashiNum: 3, rashiName: 'मिथुन' },
  क: { rashiNum: 3, rashiName: 'मिथुन' },
  छ: { rashiNum: 3, rashiName: 'मिथुन' },
  घ: { rashiNum: 3, rashiName: 'मिथुन' },
  // Cancer (कर्क)
  h: { rashiNum: 4, rashiName: 'कर्क' },
  d: { rashiNum: 4, rashiName: 'कर्क' },
  ह: { rashiNum: 4, rashiName: 'कर्क' },
  ड: { rashiNum: 4, rashiName: 'कर्क' },
  // Leo (सिंह)
  m: { rashiNum: 5, rashiName: 'सिंह' },
  t: { rashiNum: 5, rashiName: 'सिंह' },
  म: { rashiNum: 5, rashiName: 'सिंह' },
  ट: { rashiNum: 5, rashiName: 'सिंह' },
  // Virgo (कन्या)
  p: { rashiNum: 6, rashiName: 'कन्या' },
  प: { rashiNum: 6, rashiName: 'कन्या' },
  ठ: { rashiNum: 6, rashiName: 'कन्या' },
  // Libra (तुला)
  r: { rashiNum: 7, rashiName: 'तुला' },
  र: { rashiNum: 7, rashiName: 'तुला' },
  त: { rashiNum: 7, rashiName: 'तुला' },
  // Scorpio (वृश्चिक)
  n: { rashiNum: 8, rashiName: 'वृश्चिक' },
  y: { rashiNum: 8, rashiName: 'वृश्चिक' },
  न: { rashiNum: 8, rashiName: 'वृश्चिक' },
  य: { rashiNum: 8, rashiName: 'वृश्चिक' },
  // Sagittarius (धनु)
  b: { rashiNum: 9, rashiName: 'धनु' },
  भ: { rashiNum: 9, rashiName: 'धनु' },
  ध: { rashiNum: 9, rashiName: 'धनु' },
  फ: { rashiNum: 9, rashiName: 'धनु' },
  ब: { rashiNum: 9, rashiName: 'धनु' },
  // Capricorn (मकर)
  j: { rashiNum: 10, rashiName: 'मकर' },
  ज: { rashiNum: 10, rashiName: 'मकर' },
  ख: { rashiNum: 10, rashiName: 'मकर' },
  ग: { rashiNum: 10, rashiName: 'मकर' },
  // Aquarius (कुंभ)
  s: { rashiNum: 11, rashiName: 'कुंभ' },
  स: { rashiNum: 11, rashiName: 'कुंभ' },
  श: { rashiNum: 11, rashiName: 'कुंभ' },
  ष: { rashiNum: 11, rashiName: 'कुंभ' },
  द: { rashiNum: 11, rashiName: 'कुंभ' },
  // Pisces (मीन)
  f: { rashiNum: 12, rashiName: 'मीन' },
  थ: { rashiNum: 12, rashiName: 'मीन' },
  झ: { rashiNum: 12, rashiName: 'मीन' },
  ञ: { rashiNum: 12, rashiName: 'मीन' },
};

const DEFAULT_RESULT: NameRashiResult = { rashiNum: 1, rashiName: 'मेष' };

export function getRashiFromName(name: string): NameRashiResult {
  if (!name || name.trim() === '') return DEFAULT_RESULT;
  const firstChar = name.trim().charAt(0).toLowerCase();
  return RASHI_MAP[firstChar] || DEFAULT_RESULT;
}