/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Dasha Service (Vimshottari / Ashtottari / Yogini)
 * Ported from astrology-api reference: dasha.js, dasha/ashtottari.js, dasha/yogini.js
 */

import { AstroTime, Observer, Equator, Ecliptic, Body } from 'astronomy-engine';
import { getAyanamsaFromTime, normalizeAngle, localToUTC } from './engine/astro-engine-core';
import {
  generateDashaTree,
  getMoonNakshatraIndex,
  DashaNode,
  VIMSHOTTARI,
  ASHTOTTARI,
  YOGINI,
} from './engine/dasha-engine';

export interface DashaInput {
  year: number;
  month: number;
  day: number;
  hour?: number;
  minute?: number;
  timezoneOffset?: number;
  latitude?: number;
  longitude?: number;
  targetDate?: string;
  currentMahadashaOnly?: boolean;
}

export interface DashaResult {
  dashaSystem: string;
  birthDate: string;
  moonNirayana: number;
  startingNakshatra: number;
  dashas: DashaNode[];
}

export type DashaSystemKey = 'vimshottari' | 'ashtottari' | 'yogini';

function moonNirayanaFor(input: DashaInput): { moonNirayana: number; birthMs: number } {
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

  const moonEq = Equator(Body.Moon, time, obs, true, true);
  const moonEcl = Ecliptic(moonEq.vec);
  const moonNirayana = normalizeAngle(moonEcl.elon - getAyanamsaFromTime(time));

  return { moonNirayana, birthMs: dateObj.getTime() };
}

export function calculateDasha(
  input: DashaInput,
  systemKey: DashaSystemKey
): DashaResult {
  const { moonNirayana, birthMs } = moonNirayanaFor(input);
  const activeTargetMs = input.targetDate ? new Date(input.targetDate).getTime() : Date.now();

  const system =
    systemKey === 'vimshottari' ? VIMSHOTTARI : systemKey === 'ashtottari' ? ASHTOTTARI : YOGINI;

  const tree = generateDashaTree({
    system: {
      ...system,
      currentMahadashaOnly: input.currentMahadashaOnly === true,
    },
    moonNirayana,
    birthMs,
    activeTargetMs,
    maxLevel: 5,
  });

  return {
    dashaSystem:
      systemKey === 'vimshottari'
        ? 'Vimshottari Dasha (120 Years)'
        : systemKey === 'ashtottari'
          ? 'Ashtottari Dasha (108 Years)'
          : 'Yogini Dasha (36 Years)',
    birthDate: new Date(birthMs).toISOString(),
    moonNirayana,
    startingNakshatra: tree.startingNakshatra,
    dashas: tree.dashas,
  };
}

export { getMoonNakshatraIndex };