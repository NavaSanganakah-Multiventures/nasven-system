/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Shared Vedic Constants (Devanagari)
 * Single source of truth for Rashi / Nakshatra / Lords naming.
 */

export const RASHI_NAMES_HINDI = [
  'मेष', 'वृषभ', 'मिथुन', 'कर्क',
  'सिंह', 'कन्या', 'तुला', 'वृश्चिक',
  'धनु', 'मकर', 'कुंभ', 'मीन',
] as const;

export const RASHI_NAMES_EN = [
  'Aries', 'Taurus', 'Gemini', 'Cancer',
  'Leo', 'Virgo', 'Libra', 'Scorpio',
  'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces',
] as const;

export const NAKSHATRA_NAMES_HINDI = [
  'अश्विनी', 'भरणी', 'कृत्तिका', 'रोहिणी', 'मृगशिरा', 'आर्द्रा', 'पुनर्वसु', 'पुष्य', 'आश्लेषा',
  'मघा', 'पूर्वा फाल्गुनी', 'उत्तरा फाल्गुनी', 'हस्त', 'चित्रा', 'स्वाति', 'विशाखा', 'अनुराधा', 'ज्येष्ठा',
  'मूल', 'पूर्वाषाढ़ा', 'उत्तराषाढ़ा', 'श्रवण', 'धनिष्ठा', 'शतभिषा', 'पूर्वा भाद्रपद', 'उत्तरा भाद्रपद', 'रेवती',
] as const;

/** Nakshatra lords in the 9-fold Vimshottari cycle. */
export const NAKSHATRA_LORDS_HINDI = [
  'केतु', 'शुक्र', 'सूर्य', 'चंद्र', 'मंगल', 'राहु', 'गुरु', 'शनि', 'बुध',
] as const;

/** Rashi lords by sign index 0-11 (0:Sun,1:Moon,2:Mars,3:Mercury,4:Jupiter,5:Venus,6:Saturn). */
export const RASHI_LORDS_INDEX = [2, 5, 3, 1, 0, 3, 5, 2, 4, 6, 6, 4] as const;

export const PLANET_NAMES_HINDI = [
  'सूर्य', 'चंद्र', 'मंगल', 'बुध', 'गुरु', 'शुक्र', 'शनि',
] as const;

/** Lahiri Ayanamsa at J2000.0 (degrees) — reference-port value. */
export const LAHIRI_J2000 = 23.853056;

/** Standard Ayanamsa Offsets at Epoch J2000.0 (Degrees) */
export const AYANAMSA_OFFSETS_J2000 = {
  LAHIRI: 23.853056,
  RAMAN: 22.400556,
  KP: 23.774444,
  YUKTESHWAR: 21.083333,
  TRUE_CHITRA: 23.858333,
  SURYA_SIDDHANTA: 22.000000,
  SAYANA: 0.000000,
} as const;

export type AyanamsaSystem = keyof typeof AYANAMSA_OFFSETS_J2000;
export type CalculationFrame = 'geocentric' | 'topocentric';

/** Mean Rahu longitude polynomial coefficients (Meeus mean node). */
export const RAHU_MEAN = {
  a0: 125.04452,
  a1: -1934.136261,
  a2: 0.0020708,
  a3: 1 / 450000,
} as const;

/** Obliquity of the ecliptic polynomial coefficients. */
export const OBLIQUITY = {
  a0: 23.43929111,
  a1: -0.013004167,
  a2: -0.0000001639,
  a3: 0.0000005036,
} as const;

/**
 * Mean daily motion in ecliptic longitude (degrees/day) — the baseline against
 * which मंद / सम / शीघ्र / अतिचारी are classified in engine/velocity.ts.
 * Keys match the lowercase body ids used across the module.
 */
export const PLANET_MEAN_SPEED_DEG_PER_DAY: Record<string, number> = {
  sun: 0.9856,
  moon: 13.176,
  mars: 0.524,
  mercury: 4.092,
  jupiter: 0.083,
  venus: 1.602,
  saturn: 0.033,
  rahu: 0.0529,
  ketu: 0.0529,
  uranus: 0.0117,
  neptune: 0.006,
  pluto: 0.0039,
};

export const DEG_PER_RASHI = 30;
export const DEG_PER_NAKSHATRA = 360 / 27;
export const DAYS_PER_TROPICAL_YEAR = 365.2425;
export const MS_PER_DAY = 86400000;