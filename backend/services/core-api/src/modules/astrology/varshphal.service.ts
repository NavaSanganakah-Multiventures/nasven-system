/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Tajika Varshphal & Horary (Prashna) Service
 * Solar return, Muntha, Varsheshwara, Tajika Yogas & Prashna Kundli.
 * Rule 12 compliant: Sub-250 lines modular service.
 */

import { getPlanetaryPositions } from './engine/astro-logic';
import { localToUTC } from './engine/astro-engine-core';
import {
  calculateMuntha,
  calculateVarsheshwara,
  detectTajikaYogas,
  calculateSahams,
  MunthaDetails,
  TajikaYoga,
  SahamItem,
} from './engine/varshphal-logic';

export interface VarshphalInput {
  birthYear: number;
  birthMonth: number;
  birthDay: number;
  birthHour?: number;
  birthMinute?: number;
  targetYear: number;
  latitude?: number;
  longitude?: number;
  timezoneOffset?: number;
}

export interface VarshphalResponse {
  birthYear: number;
  targetYear: number;
  muntha: MunthaDetails;
  varsheshwara: { varsheshwara: string; candidates: Record<string, string>; reason: string };
  tajikaYogas: TajikaYoga[];
  sahams: SahamItem[];
}

export interface PrashnaInput {
  questionCategory: 'career' | 'marriage' | 'health' | 'wealth' | 'general';
  year?: number;
  month?: number;
  day?: number;
  hour?: number;
  minute?: number;
  latitude?: number;
  longitude?: number;
  timezoneOffset?: number;
}

export function calculateVarshphalService(input: VarshphalInput): VarshphalResponse {
  const {
    birthYear, birthMonth, birthDay,
    birthHour = 12, birthMinute = 0,
    targetYear, latitude = 0, longitude = 0, timezoneOffset = 0,
  } = input;

  const bDate = localToUTC(birthYear, birthMonth, birthDay, birthHour, birthMinute, timezoneOffset);
  const bPositions = getPlanetaryPositions(bDate, latitude, longitude);
  const bLagnaRashi = bPositions['lagna']?.rashi ?? 1;

  // Varshpravesh date (approximate to same month/day in targetYear)
  const vDate = localToUTC(targetYear, birthMonth, birthDay, birthHour, birthMinute, timezoneOffset);
  const vPositions = getPlanetaryPositions(vDate, latitude, longitude);
  const vLagnaRashi = vPositions['lagna']?.rashi ?? 1;

  const isDay = birthHour >= 6 && birthHour < 18;
  const muntha = calculateMuntha(bLagnaRashi, vLagnaRashi, birthYear, targetYear);
  const varsheshwara = calculateVarsheshwara(bLagnaRashi, vLagnaRashi, muntha.munthaRashi, isDay);

  // Detect Tajika Yogas between Fast planet (Moon) and Slow planet (Jupiter)
  const moon = { name: 'Moon', speed: 13.2, nirayana: vPositions['moon']?.nirayana ?? 0 };
  const jupiter = { name: 'Jupiter', speed: 0.08, nirayana: vPositions['jupiter']?.nirayana ?? 0 };
  const tajikaYogas = detectTajikaYogas(moon, jupiter);

  const sunN = vPositions['sun']?.nirayana ?? 0;
  const moonN = vPositions['moon']?.nirayana ?? 0;
  const lagnaN = vPositions['lagna']?.nirayana ?? 0;
  const marsN = vPositions['mars']?.nirayana ?? 0;
  const mercuryN = vPositions['mercury']?.nirayana ?? 0;
  const sahams = calculateSahams(sunN, moonN, lagnaN, isDay, marsN, mercuryN);

  return { birthYear, targetYear, muntha, varsheshwara, tajikaYogas, sahams };
}

export function calculatePrashnaService(input: PrashnaInput): Record<string, unknown> {
  const now = new Date();
  const y = input.year ?? now.getUTCFullYear();
  const m = input.month ?? now.getUTCMonth() + 1;
  const d = input.day ?? now.getUTCDate();
  const h = input.hour ?? now.getUTCHours();
  const min = input.minute ?? now.getUTCMinutes();
  const tz = input.timezoneOffset ?? 5.5;
  const lat = input.latitude ?? 28.6139;
  const lon = input.longitude ?? 77.209;

  const dateObj = localToUTC(y, m, d, h, min, tz);
  const positions = getPlanetaryPositions(dateObj, lat, lon);
  const lagnaRashi = positions['lagna']?.rashi ?? 1;

  // House mapping by query category
  const categoryMap: Record<string, { house: number; name: string }> = {
    career: { house: 10, name: 'दशम भाव (आजीविका/कर्म)' },
    marriage: { house: 7, name: 'सप्तम भाव (विवाह/साझेदारी)' },
    health: { house: 1, name: 'प्रथम भाव (तनु/आरोग्य)' },
    wealth: { house: 2, name: 'द्वितीय भाव (धन/कोश)' },
    general: { house: 1, name: 'लग्न भाव (कार्य सिद्धि)' },
  };

  const target = categoryMap[input.questionCategory] ?? categoryMap.general;
  const targetSign = ((lagnaRashi - 1 + (target.house - 1)) % 12) + 1;

  // Dynamic Shastric Prashna Evaluation from Chart Placements
  const jupRashi = positions['jupiter']?.rashi ?? 0;
  const moonRashi = positions['moon']?.rashi ?? 0;
  const satRashi = positions['saturn']?.rashi ?? 0;
  const marsRashi = positions['mars']?.rashi ?? 0;
  const venRashi = positions['venus']?.rashi ?? 0;

  let favorableScore = 50;
  const positiveNotes: string[] = [];
  const challengingNotes: string[] = [];

  // Jupiter aspect or occupancy in Karya Bhava (5th, 7th, 9th drishti or conjunction)
  const distFromJup = (targetSign - jupRashi + 12) % 12;
  if ([0, 4, 6, 8].includes(distFromJup)) {
    favorableScore += 25;
    positiveNotes.push('देवगुरु बृहस्पति का कार्य भाव पर शुभ प्रभाव');
  }

  // Venus aspect or occupancy (7th or conjunction)
  const distFromVen = (targetSign - venRashi + 12) % 12;
  if ([0, 6].includes(distFromVen)) {
    favorableScore += 15;
    positiveNotes.push('शुक्र का कार्य भाव पर सौम्य प्रभाव');
  }

  // Moon alignment with Karya Bhava
  if (moonRashi === targetSign || (targetSign - moonRashi + 12) % 12 === 6) {
    favorableScore += 10;
    positiveNotes.push('चंद्रमा का कार्य भाव से अनुकूल संबंध');
  }

  // Malefic afflictions (Saturn 3rd, 7th, 10th or Mars 4th, 7th, 8th or conjunction)
  const distFromSat = (targetSign - satRashi + 12) % 12;
  if ([0, 2, 6, 9].includes(distFromSat)) {
    favorableScore -= 20;
    challengingNotes.push('शनि के प्रभाव से कार्य में विलंब का संकेत');
  }
  const distFromMars = (targetSign - marsRashi + 12) % 12;
  if ([0, 3, 6, 7].includes(distFromMars)) {
    favorableScore -= 15;
    challengingNotes.push('मंगल के प्रभाव से अवरोध व संघर्ष');
  }

  favorableScore = Math.max(15, Math.min(95, favorableScore));
  const isFavorable = favorableScore >= 55;

  const prediction = isFavorable
    ? `प्रश्न कुंडली के अनुसार कार्य भाव (${target.name}) पर शुभ ग्रहों का प्रभाव है (${positiveNotes.join(', ') || 'सकारात्मक ग्रह स्थिति'})। कार्य सिद्धि की संभावना ${favorableScore}% अनुकूल है।`
    : `प्रश्न कुंडली में कार्य भाव (${target.name}) पर क्रूर ग्रहों का प्रभाव है (${challengingNotes.join(', ') || 'प्रतिकूल ग्रह स्थिति'})। सफलता की संभावना ${favorableScore}% है; सावधानी, धैर्य एवं अतिरिक्त प्रयास अपेक्षित हैं।`;

  return {
    queryCategory: input.questionCategory,
    karyaBhava: target.name,
    karyaSignIndex: targetSign,
    prashnaLagnaRashi: lagnaRashi,
    prashnaTimeUTC: dateObj.toISOString(),
    favorableScore,
    isFavorable,
    prediction,
  };
}
