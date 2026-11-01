/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Transit Entry Search Service (Rashi / Nakshatra)
 * Ported from astrology-api reference: transit/rashi.js and transit/nakshatra.js
 * Note: reference fetched observer elevation from open-meteo; per Rule 03 the
 * module is self-contained — elevation is fixed at 0.
 */

import { Observer, Body } from 'astronomy-engine';
import { RASHI_NAMES_EN, NAKSHATRA_NAMES_HINDI } from './engine/constants';
import {
  parseISTtoUTC,
  formatResponseTimestamps,
  getTopocentricSiderealLongitude,
  hasCrossedTarget,
  funnelSearch,
} from './engine/astro-engine-core';

const PLANET_MAP: Record<string, Body> = {
  sun: Body.Sun,
  moon: Body.Moon,
  mars: Body.Mars,
  mercury: Body.Mercury,
  jupiter: Body.Jupiter,
  venus: Body.Venus,
  saturn: Body.Saturn,
};

export interface TransitSearchInput {
  planet?: string;
  rashiIndex?: number;
  nakshatraIndex?: number;
  startYear: number;
  startMonth?: number;
  startDay?: number;
  lat?: number;
  lon?: number;
}

export type TransitTarget = 'rashi' | 'nakshatra';

export function calculateTransitEntry(
  input: TransitSearchInput,
  target: TransitTarget
): {
  planet: string;
  targetName: string;
  targetDegree: number;
  actualLongitude: number;
  observer: { lat: number; lon: number; elevation: number };
  timestampUTC: string;
  timestampIST: string;
} {
  const planet = (input.planet || (target === 'nakshatra' ? 'moon' : 'sun')).toLowerCase();
  const startYear = input.startYear;
  const startMonth = input.startMonth || 1;
  const startDay = input.startDay || 1;
  const lat = input.lat || 0;
  const lon = input.lon || 0;

  if (!PLANET_MAP[planet]) {
    throw new Error(`Invalid planet: ${planet}. Supported: sun, moon, mars, mercury, jupiter, venus, saturn.`);
  }

  const astroBody = PLANET_MAP[planet];
  const observer = new Observer(lat, lon, 0);

  let targetDegree: number;
  let targetName: string;
  if (target === 'rashi') {
    if (input.rashiIndex === undefined || input.rashiIndex < 0 || input.rashiIndex > 11) {
      throw new Error('rashiIndex must be between 0 and 11.');
    }
    targetDegree = input.rashiIndex * 30;
    targetName = RASHI_NAMES_EN[input.rashiIndex];
  } else {
    if (input.nakshatraIndex === undefined || input.nakshatraIndex < 0 || input.nakshatraIndex > 26) {
      throw new Error('nakshatraIndex must be between 0 and 26.');
    }
    targetDegree = input.nakshatraIndex * (360 / 27);
    targetName = NAKSHATRA_NAMES_HINDI[input.nakshatraIndex];
  }

  if (startYear === undefined) throw new Error('Missing required parameter: startYear.');

  const startUTC = parseISTtoUTC(startYear, startMonth, startDay, 0, 0, 0);

  const checkCondition = (currentDate: Date, previousDate: Date) => {
    const prevLon = getTopocentricSiderealLongitude(astroBody, previousDate, observer);
    const currLon = getTopocentricSiderealLongitude(astroBody, currentDate, observer);
    return hasCrossedTarget(prevLon, currLon, targetDegree);
  };

  const maxDays = planet === 'saturn' ? 12000 : planet === 'jupiter' ? 5000 : 366;
  const exactTimeUTC = funnelSearch(startUTC, checkCondition, maxDays);

  if (!exactTimeUTC) {
    throw new Error(
      `Could not find ${planet} entering ${targetName} within the search timeframe.`
    );
  }

  const finalLon = getTopocentricSiderealLongitude(astroBody, exactTimeUTC, observer);
  const timestamps = formatResponseTimestamps(exactTimeUTC);

  return {
    planet,
    targetName,
    targetDegree,
    actualLongitude: finalLon,
    observer: { lat, lon, elevation: 0 },
    ...timestamps,
  };
}