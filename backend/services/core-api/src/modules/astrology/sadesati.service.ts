/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Shani Sade Sati Service
 * Accurate 3-Phase Sade Sati, Kantaka Shani, Ashtama Shani & Transit Tracker.
 * Rule 12 compliant: Sub-250 lines modular service.
 */

import { getPlanetaryPositions } from './engine/astro-logic';
import { localToUTC } from './engine/astro-engine-core';
import {
  calculateSadeSatiLifecycle,
  getCurrentSadeSatiStatus,
  SadeSatiCycle,
  CurrentSadeSatiStatus,
} from './engine/sadesati-logic';

export interface SadeSatiInput {
  year: number;
  month: number;
  day: number;
  hour?: number;
  minute?: number;
  timezoneOffset?: number;
  latitude?: number;
  longitude?: number;
  transitYear?: number;
}

export interface SadeSatiResponse {
  natalMoonRashi: number;
  natalMoonRashiName: string;
  birthYear: number;
  currentStatus: CurrentSadeSatiStatus;
  lifecycleCycles: SadeSatiCycle[];
}

export function calculateSadeSatiService(input: SadeSatiInput): SadeSatiResponse {
  const {
    year, month, day,
    hour = 12, minute = 0, timezoneOffset = 0,
    latitude = 0, longitude = 0,
    transitYear,
  } = input;

  const birthDate = localToUTC(year, month, day, hour, minute, timezoneOffset);
  const birthPositions = getPlanetaryPositions(birthDate, latitude, longitude);
  const natalMoon = birthPositions['moon'];
  const natalMoonRashi = natalMoon ? natalMoon.rashi : 1;
  const natalMoonRashiName = natalMoon ? natalMoon.rashiName : 'मेष';

  // Current or transit date positions
  const now = transitYear ? new Date(Date.UTC(transitYear, 5, 1)) : new Date();
  const currentPositions = getPlanetaryPositions(now, latitude, longitude);
  const currentSaturnRashi = currentPositions['saturn'] ? currentPositions['saturn'].rashi : 11;

  const currentStatus = getCurrentSadeSatiStatus(natalMoonRashi, currentSaturnRashi);
  const lifecycleCycles = calculateSadeSatiLifecycle(natalMoonRashi, year);

  return {
    natalMoonRashi,
    natalMoonRashiName,
    birthYear: year,
    currentStatus,
    lifecycleCycles,
  };
}
