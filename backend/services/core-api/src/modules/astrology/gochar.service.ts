/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Gochar (Transit) Service
 * Ported from astrology-api reference: functions/api/gochar.js
 */

import { AstroTime, Observer } from 'astronomy-engine';
import { localToUTC } from './engine/astro-engine-core';
import { getPlanetaryPositions } from './engine/astro-logic';
import { BodyMotion, calculateAllMotions, calculateNodeMotion } from './engine/velocity';

export interface GocharInput {
  year: number;
  month: number;
  day: number;
  hour?: number;
  minute?: number;
  timezoneOffset?: number;
  latitude?: number;
  longitude?: number;
  targetDate?: string;
}

const CELESTIAL_BODIES = [
  'sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus',
  'saturn', 'rahu', 'ketu', 'uranus', 'neptune', 'pluto',
];

export interface GocharBodyResult {
  name: string;
  transitNirayana: number;
  transitRashi: number;
  transitRashiName: string;
  transitNakshatra: number;
  transitNakshatraName: string;
  transitNakshatraSwami: string;
  bhavFromLagna: number;
  bhavFromMoon: number;
  /** गोचर-काल की गति — भुक्ति, तात्क्षणिक दर, विक्षेप व क्रांति। */
  motion?: BodyMotion;
}

export function calculateGochar(input: GocharInput): {
  natalDate: string;
  transitDate: string;
  natalLagnaRashi: number;
  natalMoonRashi: number;
  gochar: Record<string, GocharBodyResult>;
} {
  const {
    year,
    month,
    day,
    hour = 12,
    minute = 0,
    timezoneOffset = 0,
    latitude = 0,
    longitude = 0,
    targetDate,
  } = input;

  const natalDateObj = localToUTC(year, month, day, hour, minute, timezoneOffset);
  const natalPositions = getPlanetaryPositions(natalDateObj, latitude, longitude);

  const natalLagnaRashi = natalPositions['lagna'].rashi;
  const natalMoonRashi = natalPositions['moon'].rashi;

  const transitDateObj = targetDate ? new Date(targetDate) : new Date();
  const transitPositions = getPlanetaryPositions(transitDateObj, latitude, longitude);

  const transitTime = new AstroTime(transitDateObj);
  const transitObserver = new Observer(latitude, longitude, 0);
  const motions = calculateAllMotions(transitTime, transitObserver);
  const nodeMotion = calculateNodeMotion(transitTime);

  const gochar: Record<string, GocharBodyResult> = {};

  for (const body of CELESTIAL_BODIES) {
    const t = transitPositions[body];
    const bhavFromLagna = ((t.rashi - natalLagnaRashi + 12) % 12) + 1;
    const bhavFromMoon = ((t.rashi - natalMoonRashi + 12) % 12) + 1;

    gochar[body] = {
      name: t.name,
      transitNirayana: t.nirayana,
      transitRashi: t.rashi,
      transitRashiName: t.rashiName,
      transitNakshatra: t.nakshatra || 0,
      transitNakshatraName: t.nakshatraName || '',
      transitNakshatraSwami: t.nakshatraSwami || '',
      bhavFromLagna,
      bhavFromMoon,
      motion: body === 'rahu' || body === 'ketu' ? nodeMotion : motions[body],
    };
  }

  return {
    natalDate: natalDateObj.toISOString(),
    transitDate: transitDateObj.toISOString(),
    natalLagnaRashi,
    natalMoonRashi,
    gochar,
  };
}