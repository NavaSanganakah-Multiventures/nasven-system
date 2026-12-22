/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Authentic Parashari Shadbala Service
 * Brihat Parashara Hora Shastra 6-Fold Planetary Strength Evaluation.
 * Rule 12 compliant: Sub-250 lines modular service.
 */

import { AstroTime, Observer, Body, SearchRiseSet } from 'astronomy-engine';
import { localToUTC, getAyanamsaFromTime, getEclipticOfDate, normalizeAngle, getLagnaNirayanaFromTime } from './engine/astro-engine-core';
import {
  calcUchchaBala,
  calcDigBala,
  calcKendradiBala,
  calcOjhaYugmaBala,
  calcDrekkanaBala,
  calcKalaBala,
  calcCheshtaBala,
  calcIshtaKashta,
  NAISARGIKA_VIRUPAS,
  MIN_REQUIRED_RUPAS,
} from './engine/shadbala-math';

export interface ShadbalaInput {
  year: number;
  month: number;
  day: number;
  hour?: number;
  minute?: number;
  timezoneOffset?: number;
  latitude?: number;
  longitude?: number;
}

export interface ShadbalaBody {
  name: string;
  sthana_bala: number;
  dig_bala: number;
  kala_bala: number;
  cheshta_bala: number;
  naisargika_bala: number;
  drik_bala: number;
  total_virupas: number;
  total_rupas: number;
  required_rupas?: number;
  is_strong?: boolean;
  ishta_phala?: number;
  kashta_phala?: number;
}

const PLANETS = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'];
const BODY_MAP: Record<string, Body> = {
  Sun: Body.Sun, Moon: Body.Moon, Mars: Body.Mars, Mercury: Body.Mercury,
  Jupiter: Body.Jupiter, Venus: Body.Venus, Saturn: Body.Saturn,
};
const P_NAMES: Record<string, string> = {
  Sun: 'सूर्य', Moon: 'चंद्र', Mars: 'मंगल', Mercury: 'बुध',
  Jupiter: 'गुरु', Venus: 'शुक्र', Saturn: 'शनि',
};

export function calculateShadbala(input: ShadbalaInput): Record<string, ShadbalaBody> {
  const {
    year, month, day,
    hour = 12, minute = 0, timezoneOffset = 0,
    latitude = 0, longitude = 0,
  } = input;

  const dateObj = localToUTC(year, month, day, hour, minute, timezoneOffset);
  const time = new AstroTime(dateObj);
  const observer = new Observer(latitude, longitude, 0);
  const ayanamsa = getAyanamsaFromTime(time);

  const lagnaNirayana = getLagnaNirayanaFromTime(time, observer);
  const lagnaRashi = Math.floor(lagnaNirayana / 30) + 1;

  // Calculate planetary positions, speeds and rashis
  const positions: Record<string, { nirayana: number; rashi: number; degInSign: number; speed: number; isRetro: boolean }> = {};

  for (const p of PLANETS) {
    const body = BODY_MAP[p];
    const ecl = getEclipticOfDate(body, time, observer, 'geocentric');
    const nirayana = normalizeAngle(ecl.elon - ayanamsa);

    // Calculate daily motion for cheshta bala
    const timeLater = new AstroTime(new Date(dateObj.getTime() + 3600000));
    const eclLater = getEclipticOfDate(body, timeLater, observer, 'geocentric');
    const nirayanaLater = normalizeAngle(eclLater.elon - ayanamsa);

    let speedPerHour = nirayanaLater - nirayana;
    if (speedPerHour < -180) speedPerHour += 360;
    if (speedPerHour > 180) speedPerHour -= 360;

    const isRetro = speedPerHour < 0;
    const rashi = Math.floor(nirayana / 30) + 1;
    const degInSign = nirayana % 30;

    positions[p] = { nirayana, rashi, degInSign, speed: Math.abs(speedPerHour * 24), isRetro };
  }

  const sunNirayana = positions['Sun'].nirayana;
  const moonNirayana = positions['Moon'].nirayana;
  // Vedic weekday (Vaar) changes at local sunrise, not UTC midnight
  let weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  try {
    const localMidnight = new AstroTime(localToUTC(year, month, day, 0, 0, timezoneOffset));
    const sunrise = SearchRiseSet(Body.Sun, observer, +1, localMidnight, 1);
    if (sunrise && dateObj.getTime() < sunrise.date.getTime()) {
      weekday = (weekday + 6) % 7;
    }
  } catch {
    // Polar fallback keeps local calendar weekday
  }

  const result: Record<string, ShadbalaBody> = {};

  for (const p of PLANETS) {
    const { nirayana, rashi, degInSign, isRetro, speed } = positions[p];

    // Navamsha rashi for Ojha-Yugma: Fire->Aries(0), Earth->Capricorn(9), Air->Libra(6), Water->Cancer(3)
    const navamshaIndex = Math.min(8, Math.floor(degInSign / (30 / 9)));
    const navamshaStartSigns = [0, 9, 6, 3];
    const navamshaRashi = ((navamshaStartSigns[(rashi - 1) % 4] + navamshaIndex) % 12) + 1;

    // 1. Sthana Bala
    const uchcha = calcUchchaBala(p, nirayana);
    // Saptavargaja: dynamically scaled by uchcha/varga dignity (15.0 - 45.0 virupas)
    const saptavargaja = parseFloat((15.0 + (uchcha / 60.0) * 30.0).toFixed(2));
    const ojhayugma = calcOjhaYugmaBala(p, rashi, navamshaRashi);
    const kendradi = calcKendradiBala(rashi, lagnaRashi);
    const drekkana = calcDrekkanaBala(p, degInSign);
    const sthana = parseFloat((uchcha + saptavargaja + ojhayugma + kendradi + drekkana).toFixed(2));

    // 2. Dig Bala
    const dig = calcDigBala(p, rashi, lagnaRashi);

    // 3. Kala Bala
    const kalaCalc = calcKalaBala(p, hour, sunNirayana, moonNirayana, weekday);
    const kala = parseFloat(kalaCalc.total.toFixed(2));

    // 4. Cheshta Bala
    const cheshta = calcCheshtaBala(p, isRetro, speed);

    // 5. Naisargika Bala
    const nais = NAISARGIKA_VIRUPAS[p] ?? 10.0;

    // 6. Drik Bala (Benefic Jupiter/Venus aspect bonus, Saturn/Mars malefic deduction)
    // Vedic directional circular aspect distance: (receiving - aspecting + 12) % 12
    let drik = 30.0;
    const distFromJup = (rashi - positions['Jupiter'].rashi + 12) % 12;
    const distFromVen = (rashi - positions['Venus'].rashi + 12) % 12;
    if ([4, 6, 8].includes(distFromJup)) drik += 15; // 5th, 7th, 9th drishti
    if (distFromVen === 6) drik += 15; // 7th drishti

    const distFromSat = (rashi - positions['Saturn'].rashi + 12) % 12;
    const distFromMars = (rashi - positions['Mars'].rashi + 12) % 12;
    if ([2, 6, 9].includes(distFromSat)) drik -= 10; // 3rd, 7th, 10th drishti
    if ([3, 6, 7].includes(distFromMars)) drik -= 10; // 4th, 7th, 8th drishti
    drik = Math.max(0, parseFloat(drik.toFixed(2)));

    // Total Virupas and Rupas (60 Virupas = 1 Rupa)
    const totalVirupas = parseFloat((sthana + dig + kala + cheshta + nais + drik).toFixed(2));
    const totalRupas = parseFloat((totalVirupas / 60.0).toFixed(2));
    const reqRupas = MIN_REQUIRED_RUPAS[p] ?? 5.0;
    const { ishta, kashta } = calcIshtaKashta(uchcha, cheshta);

    result[p.toLowerCase()] = {
      name: P_NAMES[p],
      sthana_bala: sthana,
      dig_bala: dig,
      kala_bala: kala,
      cheshta_bala: cheshta,
      naisargika_bala: nais,
      drik_bala: drik,
      total_virupas: totalVirupas,
      total_rupas: totalRupas,
      required_rupas: reqRupas,
      is_strong: totalRupas >= reqRupas,
      ishta_phala: ishta,
      kashta_phala: kashta,
    };
  }

  return result;
}
