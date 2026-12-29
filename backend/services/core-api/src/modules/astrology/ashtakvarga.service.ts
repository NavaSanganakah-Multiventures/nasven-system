/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Ashtakvarga Service (Bhinna + Sarva)
 * Ported from astrology-api reference: functions/api/ashtakvarga.js
 */

import { localToUTC } from './engine/astro-engine-core';
import { getPlanetaryPositions } from './engine/astro-logic';
import { BAV_RULES, BAV_PLANET_KEYS, BAV_REFERENCE_KEYS, RASHI_NAMES_EN_HINDI } from './engine/bav-rules';

export interface AshtakvargaInput {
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

export interface AshtakvargaResult {
  lagna: string;
  sarvashtakvarga: Record<string, { points: number; interpretation: string }>;
  bhinnaAshtakvarga: Record<string, Record<string, number>>;
}

export function calculateAshtakvarga(input: AshtakvargaInput): AshtakvargaResult {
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
  // Preserve the engine's no-selector Lahiri/geocentric defaults.
  const planets = getPlanetaryPositions(dateObj, latitude, longitude, {
    ayanamsa: input.ayanamsa,
    observerFrame: input.calculationMode || input.observerType,
  });

  const positions: Record<string, number> = {
    sun: planets.sun.rashi,
    moon: planets.moon.rashi,
    mars: planets.mars.rashi,
    mercury: planets.mercury.rashi,
    jupiter: planets.jupiter.rashi,
    venus: planets.venus.rashi,
    saturn: planets.saturn.rashi,
    lagna: planets.lagna.rashi,
  };

  const bhinnaAshtakvarga: Record<string, Record<string, number>> = {};
  const sarvaAshtakvargaData = Array(12).fill(0) as number[];

  for (const targetPlanet of BAV_PLANET_KEYS) {
    const planetKey = targetPlanet.charAt(0).toUpperCase() + targetPlanet.slice(1);
    bhinnaAshtakvarga[planetKey] = {};
    for (let i = 0; i < 12; i++) {
      bhinnaAshtakvarga[planetKey][RASHI_NAMES_EN_HINDI[i]] = 0;
    }
  }

  for (const targetPlanet of BAV_PLANET_KEYS) {
    const planetKey = targetPlanet.charAt(0).toUpperCase() + targetPlanet.slice(1);
    const rules = BAV_RULES[targetPlanet];

    for (const ref of BAV_REFERENCE_KEYS) {
      const refRashi = positions[ref];
      const housesToGetPoint = rules[ref];

      for (const houseOffset of housesToGetPoint) {
        const targetRashiIdx = (refRashi + houseOffset - 2) % 12;
        bhinnaAshtakvarga[planetKey][RASHI_NAMES_EN_HINDI[targetRashiIdx]] += 1;
        sarvaAshtakvargaData[targetRashiIdx] += 1;
      }
    }
  }

  const sarvashtakvarga: Record<string, { points: number; interpretation: string }> = {};
  for (let i = 0; i < 12; i++) {
    const points = sarvaAshtakvargaData[i];
    let interpretation = 'सामान्य (28 बिंदु)';
    if (points > 28) interpretation = 'अत्यंत शुभ (28 से अधिक बिंदु)';
    else if (points < 28) interpretation = 'कष्टकारी/कमजोर (28 से कम बिंदु)';
    sarvashtakvarga[RASHI_NAMES_EN_HINDI[i]] = { points, interpretation };
  }

  return {
    lagna: RASHI_NAMES_EN_HINDI[positions.lagna - 1],
    sarvashtakvarga,
    bhinnaAshtakvarga,
  };
}