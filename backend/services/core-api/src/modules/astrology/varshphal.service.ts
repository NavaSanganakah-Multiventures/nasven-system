/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Tajika Varshphal & Horary (Prashna) Service
 * Solar return, Muntha, Varsheshwara, Tajika Yogas & Prashna Kundli.
 * Rule 12 compliant: Sub-250 lines modular service.
 */

import { AstroTime, Body, Observer, SearchRiseSet } from 'astronomy-engine';
import { getPlanetaryPositions } from './engine/astro-logic';
import { localToUTC, funnelSearch, hasCrossedTarget, getEclipticOfDate, getAyanamsaFromTime, normalizeAngle } from './engine/astro-engine-core';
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
  const birthSunLon = bPositions['sun']?.nirayana ?? 0;

  // Exact Tajika Varshpravesh (Solar Return): Sun returns to natal sidereal longitude
  const obs = new Observer(latitude, longitude, 0);
  const getSunNirayana = (d: Date): number => {
    const t = new AstroTime(d);
    const ecl = getEclipticOfDate(Body.Sun, t, obs, 'geocentric');
    return normalizeAngle(ecl.elon - getAyanamsaFromTime(t));
  };
  const fallbackDate = localToUTC(targetYear, birthMonth, birthDay, birthHour, birthMinute, timezoneOffset);
  const searchStart = new Date(fallbackDate.getTime() - 3 * 24 * 3600000);
  const vDate =
    funnelSearch(
      searchStart,
      (curr, prev) => hasCrossedTarget(getSunNirayana(prev), getSunNirayana(curr), birthSunLon),
      10
    ) ?? fallbackDate;
  const vPositions = getPlanetaryPositions(vDate, latitude, longitude);
  const vLagnaRashi = vPositions['lagna']?.rashi ?? 1;

  // Determine day/night from local sunrise/sunset at Varshpravesh
  const vLocal = new Date(vDate.getTime() + timezoneOffset * 3600000);
  const vMidnightUtc = localToUTC(vLocal.getUTCFullYear(), vLocal.getUTCMonth() + 1, vLocal.getUTCDate(), 0, 0, timezoneOffset);
  let isDay = vLocal.getUTCHours() >= 6 && vLocal.getUTCHours() < 18;
  try {
    const rise = SearchRiseSet(Body.Sun, obs, +1, new AstroTime(vMidnightUtc), 1);
    const set = SearchRiseSet(Body.Sun, obs, -1, new AstroTime(vMidnightUtc), 1);
    if (rise && set) isDay = vDate.getTime() >= rise.date.getTime() && vDate.getTime() < set.date.getTime();
  } catch {
    // Polar fallback keeps hour-based isDay
  }

  const muntha = calculateMuntha(bLagnaRashi, vLagnaRashi, birthYear, targetYear);
  const varsheshwara = calculateVarsheshwara(bLagnaRashi, vLagnaRashi, muntha.munthaRashi, isDay);

  // Detect Tajika Yogas across all 7 classical planets using actual daily speeds
  const prevPositions = getPlanetaryPositions(new Date(vDate.getTime() - 24 * 3600000), latitude, longitude);
  const planetList = ['sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn'].map((key) => {
    const currLon = vPositions[key]?.nirayana ?? 0;
    const prevLon = prevPositions[key]?.nirayana ?? currLon;
    let speed = currLon - prevLon;
    if (speed < -180) speed += 360;
    if (speed > 180) speed -= 360;
    return { name: key.charAt(0).toUpperCase() + key.slice(1), speed, nirayana: currLon };
  });
  const tajikaYogas: TajikaYoga[] = [];
  for (let i = 0; i < planetList.length; i++) {
    for (let j = i + 1; j < planetList.length; j++) {
      tajikaYogas.push(...detectTajikaYogas(planetList[i], planetList[j]));
    }
  }

  const sunN = vPositions['sun']?.nirayana ?? 0;
  const moonN = vPositions['moon']?.nirayana ?? 0;
  const lagnaN = vPositions['lagna']?.nirayana ?? 0;
  const marsN = vPositions['mars']?.nirayana ?? 0;
  const mercuryN = vPositions['mercury']?.nirayana ?? 0;
  const sahams = calculateSahams(sunN, moonN, lagnaN, isDay, marsN, mercuryN);

  return { birthYear, targetYear, muntha, varsheshwara, tajikaYogas, sahams };
}

export function calculatePrashnaService(input: PrashnaInput): Record<string, unknown> {
  const tz = input.timezoneOffset ?? 5.5;
  const now = new Date();
  // Shift current instant by tz before reading default wall-clock fields so omitted time means "now"
  const localNow = new Date(now.getTime() + tz * 3600000);
  const y = input.year ?? localNow.getUTCFullYear();
  const m = input.month ?? localNow.getUTCMonth() + 1;
  const d = input.day ?? localNow.getUTCDate();
  const h = input.hour ?? localNow.getUTCHours();
  const min = input.minute ?? localNow.getUTCMinutes();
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
