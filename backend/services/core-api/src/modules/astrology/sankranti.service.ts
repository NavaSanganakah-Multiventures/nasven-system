/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Sankranti (Solar Ingress) Search Service
 * Ported from astrology-api reference: functions/api/sankranti.js
 */

import * as Astronomy from 'astronomy-engine';
import { RASHI_NAMES_EN } from './engine/constants';
import { getLahiriAyanamsa, normalizeAngle, hasCrossedTarget } from './engine/astro-engine-core';

export interface SankrantiInput {
  year: number;
  rashiIndex: number;
}

export interface SankrantiResult {
  year: number;
  month: number;
  date: number;
  hour: number;
  minute: number;
  second: number;
  rashiName: string;
  targetDegree: number;
  actualLongitude: number;
  timestampUTC: string;
}

function getSiderealLongitude(date: Date): number {
  const time = new Astronomy.AstroTime(date);
  const vec = Astronomy.GeoVector(Astronomy.Body.Sun, time, true);
  const ecl = Astronomy.Ecliptic(vec);
  return normalizeAngle(ecl.elon - getLahiriAyanamsa(date));
}

export function calculateSankranti(input: SankrantiInput): SankrantiResult {
  const { year, rashiIndex } = input;

  if (rashiIndex < 0 || rashiIndex > 11) {
    throw new Error('rashiIndex must be a number between 0 and 11.');
  }

  const targetDegree = rashiIndex * 30;
  const rashiName = RASHI_NAMES_EN[rashiIndex];

  let currentDate = new Date(Date.UTC(year - 1, 11, 1, 0, 0, 0));
  let targetCrossed = false;
  let previousLon = getSiderealLongitude(currentDate);

  while (!targetCrossed && currentDate.getUTCFullYear() <= year + 1) {
    currentDate.setUTCDate(currentDate.getUTCDate() + 1);
    const currentLon = getSiderealLongitude(currentDate);
    if (hasCrossedTarget(previousLon, currentLon, targetDegree)) {
      targetCrossed = true;
      break;
    }
    previousLon = currentLon;
  }

  if (!targetCrossed) {
    throw new Error('Could not find Sankranti in the given timeframe.');
  }

  currentDate.setUTCDate(currentDate.getUTCDate() - 1);
  previousLon = getSiderealLongitude(currentDate);
  targetCrossed = false;
  for (let i = 0; i <= 24; i++) {
    currentDate.setUTCHours(currentDate.getUTCHours() + 1);
    const currentLon = getSiderealLongitude(currentDate);
    if (hasCrossedTarget(previousLon, currentLon, targetDegree)) {
      targetCrossed = true;
      break;
    }
    previousLon = currentLon;
  }

  currentDate.setUTCHours(currentDate.getUTCHours() - 1);
  previousLon = getSiderealLongitude(currentDate);
  targetCrossed = false;
  for (let i = 0; i <= 60; i++) {
    currentDate.setUTCMinutes(currentDate.getUTCMinutes() + 1);
    const currentLon = getSiderealLongitude(currentDate);
    if (hasCrossedTarget(previousLon, currentLon, targetDegree)) {
      targetCrossed = true;
      break;
    }
    previousLon = currentLon;
  }

  currentDate.setUTCMinutes(currentDate.getUTCMinutes() - 1);
  previousLon = getSiderealLongitude(currentDate);
  targetCrossed = false;
  let finalLon = 0;
  for (let i = 0; i <= 60; i++) {
    currentDate.setUTCSeconds(currentDate.getUTCSeconds() + 1);
    const currentLon = getSiderealLongitude(currentDate);
    if (hasCrossedTarget(previousLon, currentLon, targetDegree)) {
      targetCrossed = true;
      finalLon = currentLon;
      break;
    }
    previousLon = currentLon;
  }

  return {
    year: currentDate.getUTCFullYear(),
    month: currentDate.getUTCMonth() + 1,
    date: currentDate.getUTCDate(),
    hour: currentDate.getUTCHours(),
    minute: currentDate.getUTCMinutes(),
    second: currentDate.getUTCSeconds(),
    rashiName,
    targetDegree,
    actualLongitude: finalLon,
    timestampUTC: currentDate.toISOString(),
  };
}