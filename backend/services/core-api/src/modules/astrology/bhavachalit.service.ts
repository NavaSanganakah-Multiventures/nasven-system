/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Bhavachalit (Sri Pati / Porphyry Houses) Service
 * Ported from astrology-api reference: functions/api/bhavachalit.js
 */

import { AstroTime, Observer, SiderealTime, Body } from 'astronomy-engine';
import { localToUTC, getAyanamsaFromTime, getEclipticOfDate, getRahuSayana, normalizeAngle, getObliquityDegrees, normalizeCalculationFrame } from './engine/astro-engine-core';

export interface BhavachalitInput {
  year: number;
  month: number;
  day: number;
  hour?: number;
  minute?: number;
  timezoneOffset?: number;
  latitude?: number;
  longitude?: number;
  ayanamsa?: string;
  observerType?: string;
  calculationMode?: string;
}

export interface BhavaBoundary {
  house: number;
  start: number;
  cusp: number;
  end: number;
  planets: Array<{ name: string; degree: number }>;
}

const BODY_MAP: Record<string, Body> = {
  Sun: Body.Sun, Moon: Body.Moon, Mars: Body.Mars, Mercury: Body.Mercury,
  Jupiter: Body.Jupiter, Venus: Body.Venus, Saturn: Body.Saturn,
};

const PLANETS = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'];
const P_NAMES: Record<string, string> = {
  Sun: 'सूर्य', Moon: 'चंद्र', Mars: 'मंगल', Mercury: 'बुध',
  Jupiter: 'गुरु', Venus: 'शुक्र', Saturn: 'शनि',
};

function angularDist(a: number, b: number): number {
  let diff = b - a;
  if (diff < 0) diff += 360;
  return diff;
}

export function calculateBhavachalit(input: BhavachalitInput): BhavaBoundary[] {
  const {
    year,
    month,
    day,
    hour = 12,
    minute = 0,
    timezoneOffset = 0,
    latitude = 0,
    longitude = 0,
  } = input;

  const dateObj = localToUTC(year, month, day, hour, minute, timezoneOffset);
  const time = new AstroTime(dateObj);
  const obs = new Observer(latitude, longitude, 0);

  const T = time.tt / 36525.0;
  const ayanamsa = getAyanamsaFromTime(time, input.ayanamsa || 'LAHIRI');
  // This endpoint historically used topocentric longitudes without a selector.
  const calculationMode = normalizeCalculationFrame(input.calculationMode || input.observerType || 'topocentric');

  // 1. Lagna (1st house cusp)
  const gmst = SiderealTime(time);
  const lst = (gmst + obs.longitude / 15.0) % 24.0;
  const lstRad = (lst * 15.0 * Math.PI) / 180.0;
  const oblRad = (getObliquityDegrees(T) * Math.PI) / 180.0;
  const latRad = (obs.latitude * Math.PI) / 180.0;

  const lagnaSayana = normalizeAngle(
    (Math.atan2(
      Math.cos(lstRad),
      -(Math.sin(lstRad) * Math.cos(oblRad) + Math.tan(latRad) * Math.sin(oblRad))
    ) *
      180.0) /
      Math.PI
  );
  const lagnaNirayana = normalizeAngle(lagnaSayana - ayanamsa);

  // 2. Midheaven (10th cusp)
  const mcSayana = normalizeAngle(
    (Math.atan2(Math.sin(lstRad), Math.cos(lstRad) * Math.cos(oblRad)) * 180.0) / Math.PI
  );
  const mcNirayana = normalizeAngle(mcSayana - ayanamsa);

  const icNirayana = (mcNirayana + 180) % 360;
  const descNirayana = (lagnaNirayana + 180) % 360;

  const quad1 = angularDist(lagnaNirayana, icNirayana);
  const quad2 = angularDist(icNirayana, descNirayana);
  const quad3 = angularDist(descNirayana, mcNirayana);
  const quad4 = angularDist(mcNirayana, lagnaNirayana);

  const cusps = Array(12).fill(0) as number[];
  cusps[0] = lagnaNirayana;
  cusps[1] = (lagnaNirayana + quad1 / 3) % 360;
  cusps[2] = (lagnaNirayana + (2 * quad1) / 3) % 360;
  cusps[3] = icNirayana;
  cusps[4] = (icNirayana + quad2 / 3) % 360;
  cusps[5] = (icNirayana + (2 * quad2) / 3) % 360;
  cusps[6] = descNirayana;
  cusps[7] = (descNirayana + quad3 / 3) % 360;
  cusps[8] = (descNirayana + (2 * quad3) / 3) % 360;
  cusps[9] = mcNirayana;
  cusps[10] = (mcNirayana + quad4 / 3) % 360;
  cusps[11] = (mcNirayana + (2 * quad4) / 3) % 360;

  const boundaries: BhavaBoundary[] = [];
  const rawRanges: Array<{ start: number; end: number }> = [];
  for (let i = 0; i < 12; i++) {
    const currentCusp = cusps[i];
    const prevCusp = cusps[(i + 11) % 12];
    const nextCusp = cusps[(i + 1) % 12];

    const start = (prevCusp + angularDist(prevCusp, currentCusp) / 2) % 360;
    const end = (currentCusp + angularDist(currentCusp, nextCusp) / 2) % 360;
    rawRanges.push({ start, end });

    boundaries.push({
      house: i + 1,
      start: parseFloat(start.toFixed(2)),
      cusp: parseFloat(currentCusp.toFixed(2)),
      end: parseFloat(end.toFixed(2)),
      planets: [],
    });
  }

  // 3. Place planets (7 + Rahu/Ketu)
  const rahuNirayana = normalizeAngle(getRahuSayana(T) - ayanamsa);
  const ketuNirayana = (rahuNirayana + 180) % 360;

  const planetPositions: Array<{ name: string; lon: number }> = [
    { name: 'राहु', lon: rahuNirayana },
    { name: 'केतु', lon: ketuNirayana },
  ];

  for (const p of PLANETS) {
    const ecl = getEclipticOfDate(BODY_MAP[p], time, obs, calculationMode);
    const nirayana = normalizeAngle(ecl.elon - ayanamsa);
    planetPositions.push({ name: P_NAMES[p], lon: nirayana });
  }

  const getHouseForPlanet = (lon: number): number => {
    for (let i = 0; i < 12; i++) {
      const h = rawRanges[i];
      if (h.start < h.end) {
        if (lon >= h.start && lon < h.end) return i;
      } else if (lon >= h.start || lon < h.end) {
        return i;
      }
    }
    return 0;
  };

  for (const p of planetPositions) {
    const hIndex = getHouseForPlanet(p.lon);
    boundaries[hIndex].planets.push({ name: p.name, degree: parseFloat(p.lon.toFixed(2)) });
  }

  return boundaries;
}