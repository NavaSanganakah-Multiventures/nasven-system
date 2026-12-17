/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Astro (Planetary Positions) Service
 * Ported from astrology-api reference: functions/api/astro.js
 */

import { AstroTime, Observer, Body } from 'astronomy-engine';
import {
  RASHI_NAMES_HINDI,
  NAKSHATRA_NAMES_HINDI,
  NAKSHATRA_LORDS_HINDI,
} from './engine/constants';
import {
  normalizeAngle,
  getRahuSayana,
  getLagnaNirayanaFromTime,
  getAyanamsaInfo,
  getBodyEcliptic,
  normalizeCalculationFrame,
  localToUTC,
} from './engine/astro-engine-core';

export interface AstroInput {
  year: number;
  month: number;
  day: number;
  hour?: number;
  minute?: number;
  timezoneOffset?: number;
  latitude?: number;
  longitude?: number;
  ayanamsa?: string;
  observerType?: 'geocentric' | 'topocentric' | string;
  calculationMode?: 'geocentric' | 'topocentric' | string;
}

export interface AstroBodyResult {
  name: string;
  sayana: number;
  nirayana: number;
  latitude?: number;
  rashi: number;
  rashiName: string;
  nakshatra: number;
  nakshatraName: string;
  nakshatra_swami: string;
  bhav: number;
  /** Daily motion in degrees. Negative means retrograde (vakri). */
  dailySpeed?: number;
  isRetrograde?: boolean;
}

const PLANETS: Array<{ eng: string; hin: string; body: Body }> = [
  { eng: 'Sun', hin: 'सूर्य', body: Body.Sun },
  { eng: 'Moon', hin: 'चंद्र', body: Body.Moon },
  { eng: 'Mars', hin: 'मंगल', body: Body.Mars },
  { eng: 'Mercury', hin: 'बुध', body: Body.Mercury },
  { eng: 'Jupiter', hin: 'गुरु', body: Body.Jupiter },
  { eng: 'Venus', hin: 'शुक्र', body: Body.Venus },
  { eng: 'Saturn', hin: 'शनि', body: Body.Saturn },
  { eng: 'Uranus', hin: 'अरुण', body: Body.Uranus },
  { eng: 'Neptune', hin: 'वरुण', body: Body.Neptune },
  { eng: 'Pluto', hin: 'यम', body: Body.Pluto },
];

export function calculateAstro(input: AstroInput): {
  julianDay: number;
  ayanamsa: { name: string; value: number; system: string };
  calculationMode: 'geocentric' | 'topocentric';
  planets: Record<string, AstroBodyResult>;
} {
  const {
    year,
    month,
    day,
    hour = 0,
    minute = 0,
    timezoneOffset = 0,
    latitude = 0,
    longitude = 0,
    ayanamsa: ayanamsaInput,
    observerType,
    calculationMode: calcModeInput,
  } = input;

  // One local->UTC conversion for every engine (panchang, chart, varga, ...):
  // an inline copy here could silently drift from the shared helper.
  const dateObj = localToUTC(year, month, day, hour, minute, timezoneOffset);

  const time = new AstroTime(dateObj);
  const observer = new Observer(latitude, longitude, 0);

  const T = time.tt / 36525.0;
  const calculationMode = normalizeCalculationFrame(calcModeInput || observerType || 'geocentric');
  const ayanamsaInfo = getAyanamsaInfo(time, ayanamsaInput || 'LAHIRI');
  const ayanamsa = ayanamsaInfo.value;

  const lagnaNirayana = getLagnaNirayanaFromTime(time, observer, ayanamsaInfo.system);
  const lagnaRashi = Math.floor(lagnaNirayana / 30) + 1;

  function getVedicDetails(nirayanaLon: number): Omit<AstroBodyResult, 'name' | 'sayana' | 'nirayana'> {
    const rashi = Math.floor(nirayanaLon / 30) + 1;
    const nakshatraIndex = Math.floor(nirayanaLon / (360 / 27));
    const bhav = ((rashi - lagnaRashi + 12) % 12) + 1;
    return {
      rashi,
      rashiName: RASHI_NAMES_HINDI[rashi - 1],
      nakshatra: nakshatraIndex + 1,
      nakshatraName: NAKSHATRA_NAMES_HINDI[nakshatraIndex],
      nakshatra_swami: NAKSHATRA_LORDS_HINDI[nakshatraIndex % 9],
      bhav,
    };
  }

  const positions: Record<string, AstroBodyResult> = {};

  positions['lagna'] = {
    name: 'लग्न',
    sayana: normalizeAngle(lagnaNirayana + ayanamsa),
    nirayana: lagnaNirayana,
    ...getVedicDetails(lagnaNirayana),
  };

  // Compare with the previous sidereal day to derive speed/retrogression.
  // Ephemeris already does this; the deep report reused `positions` without
  // it, so every planet was printed as "मार्गी" in the PDF.
  const previousTime = new AstroTime(new Date(dateObj.getTime() - 24 * 60 * 60 * 1000));

  for (const p of PLANETS) {
    const ecl = getBodyEcliptic(p.body, time, observer, calculationMode);
    const previous = getBodyEcliptic(p.body, previousTime, observer, calculationMode);
    const sayana = ecl.elon;
    const nirayana = normalizeAngle(sayana - ayanamsa);

    let dailySpeed = sayana - previous.elon;
    if (dailySpeed < -180) dailySpeed += 360;
    if (dailySpeed > 180) dailySpeed -= 360;
    const isRetrograde = dailySpeed < 0 && p.eng !== 'Sun' && p.eng !== 'Moon';

    positions[p.eng.toLowerCase()] = {
      name: p.hin,
      sayana,
      nirayana,
      latitude: ecl.elat,
      dailySpeed,
      isRetrograde,
      ...getVedicDetails(nirayana),
    };
  }

  const rahuSayana = normalizeAngle(getRahuSayana(T));
  const rahuNirayana = normalizeAngle(rahuSayana - ayanamsa);
  positions['rahu'] = {
    name: 'राहु',
    sayana: rahuSayana,
    nirayana: rahuNirayana,
    latitude: 0,
    isRetrograde: true,
    ...getVedicDetails(rahuNirayana),
  };

  const ketuSayana = normalizeAngle(rahuSayana + 180);
  const ketuNirayana = normalizeAngle(ketuSayana - ayanamsa);
  positions['ketu'] = {
    name: 'केतु',
    sayana: ketuSayana,
    nirayana: ketuNirayana,
    latitude: 0,
    isRetrograde: true,
    ...getVedicDetails(ketuNirayana),
  };

  return {
    julianDay: time.ut,
    ayanamsa: ayanamsaInfo,
    calculationMode,
    planets: positions,
  };
}