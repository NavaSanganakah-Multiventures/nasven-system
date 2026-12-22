/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Krishnamurti Paddhati (KP) Service
 * Computes KP Placidus Cusps, Sub-Lords, Significators & Ruling Planets.
 * Rule 12 compliant: Sub-250 lines modular service.
 */

import { AstroTime, Body, Observer, SearchRiseSet } from 'astronomy-engine';
import { getPlanetaryPositions } from './engine/astro-logic';
import { localToUTC, getLagnaNirayanaFromTime, getMcNirayanaFromTime } from './engine/astro-engine-core';
import {
  getKpDetails,
  calculatePlacidusCusps,
  calculateRulingPlanets,
  calculateKpSignificators,
  KpPosition,
  KpRulingPlanets,
  KpSignificator,
} from './engine/kp-logic';

export interface KpInput {
  year: number;
  month: number;
  day: number;
  hour?: number;
  minute?: number;
  timezoneOffset?: number;
  latitude?: number;
  longitude?: number;
}

export interface KpResponse {
  cusps: Array<{ house: number; cusp: number; kp: KpPosition }>;
  planets: Record<string, { nirayana: number; rashi: number; kp: KpPosition }>;
  rulingPlanets: KpRulingPlanets;
  significators: KpSignificator[];
}

export function calculateKpService(input: KpInput): KpResponse {
  const {
    year, month, day,
    hour = 12, minute = 0, timezoneOffset = 0,
    latitude = 0, longitude = 0,
  } = input;

  const dateObj = localToUTC(year, month, day, hour, minute, timezoneOffset);
  const time = new AstroTime(dateObj);
  const observer = new Observer(latitude, longitude, 0);
  // KP Ruling Planets Day Lord follows local sunrise-to-sunrise weekday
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
  const lagnaNirayana = getLagnaNirayanaFromTime(time, observer);
  const mcNirayana = getMcNirayanaFromTime(time, observer);

  // 1. Authentic Placidus Cusps for KP
  const placidusHouses = calculatePlacidusCusps(lagnaNirayana, mcNirayana);
  const cusps = placidusHouses.map((h) => ({
    house: h.house,
    cusp: parseFloat(h.cusp.toFixed(4)),
    kp: getKpDetails(h.cusp),
  }));

  // 2. Planets KP details
  const rawPlanets = getPlanetaryPositions(dateObj, latitude, longitude);
  const planets: Record<string, { nirayana: number; rashi: number; kp: KpPosition }> = {};
  const sigPlanetsMap: Record<string, { nirayana: number; starLord: string }> = {};

  const planetKeys = ['sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn', 'rahu', 'ketu'];
  for (const k of planetKeys) {
    if (rawPlanets[k]) {
      const nirayana = rawPlanets[k].nirayana;
      const kp = getKpDetails(nirayana);
      planets[k] = {
        nirayana: parseFloat(nirayana.toFixed(4)),
        rashi: rawPlanets[k].rashi,
        kp,
      };
      sigPlanetsMap[k] = { nirayana, starLord: kp.starLord };
    }
  }

  // 3. Ruling Planets
  const moonNirayana = rawPlanets['moon']?.nirayana ?? 0;
  const rulingPlanets = calculateRulingPlanets(lagnaNirayana, moonNirayana, weekday);

  // 4. Significators
  const houseCusps = cusps.map((c) => ({ house: c.house, cusp: c.cusp }));
  const significators = calculateKpSignificators(houseCusps, sigPlanetsMap);

  return { cusps, planets, rulingPlanets, significators };
}
