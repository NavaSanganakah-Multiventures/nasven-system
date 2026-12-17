/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Planetary Positions (Nirayana) Engine
 * Ported from astrology-api reference: functions/utils/astroLogic.js
 */

import { AstroTime, Observer, SiderealTime, Body } from 'astronomy-engine';
import {
  RASHI_NAMES_HINDI,
  NAKSHATRA_NAMES_HINDI,
  NAKSHATRA_LORDS_HINDI,
  DEG_PER_RASHI,
  DEG_PER_NAKSHATRA,
} from './constants';
import {
  normalizeAngle,
  toNirayana,
  getAyanamsaFromTime,
  getRahuSayana,
  getObliquityDegrees,
  getBodyEcliptic,
  normalizeCalculationFrame,
} from './astro-engine-core';

export interface VedicPosition {
  name: string;
  rashi: number;
  rashiName: string;
  nirayana: number;
  nakshatra?: number;
  nakshatraName?: string;
  nakshatraSwami?: string;
  rashiNum?: number;
}

export type PlanetaryPositions = Record<string, VedicPosition>;

const PLANETS: Array<{ id: string; name: string; obj: Body }> = [
  { id: 'Sun', name: 'सूर्य', obj: Body.Sun },
  { id: 'Moon', name: 'चंद्र', obj: Body.Moon },
  { id: 'Mars', name: 'मंगल', obj: Body.Mars },
  { id: 'Mercury', name: 'बुध', obj: Body.Mercury },
  { id: 'Jupiter', name: 'गुरु', obj: Body.Jupiter },
  { id: 'Venus', name: 'शुक्र', obj: Body.Venus },
  { id: 'Saturn', name: 'शनि', obj: Body.Saturn },
  { id: 'Uranus', name: 'अरुण', obj: Body.Uranus },
  { id: 'Neptune', name: 'वरुण', obj: Body.Neptune },
  { id: 'Pluto', name: 'यम', obj: Body.Pluto },
];

function getDetails(nirayana: number, includeNakshatra: boolean): Omit<VedicPosition, 'name'> {
  const rashi = Math.floor(nirayana / DEG_PER_RASHI) + 1;
  const base: Omit<VedicPosition, 'name'> = {
    rashi,
    rashiName: RASHI_NAMES_HINDI[rashi - 1],
    nirayana,
  };
  if (includeNakshatra) {
    const nakshatraIndex = Math.floor(nirayana / DEG_PER_NAKSHATRA);
    base.nakshatra = nakshatraIndex + 1;
    base.nakshatraName = NAKSHATRA_NAMES_HINDI[nakshatraIndex];
    base.nakshatraSwami = NAKSHATRA_LORDS_HINDI[nakshatraIndex % 9];
  }
  return base;
}

/** Nirayana (sidereal) lagna for a date, latitude and longitude with selectable ayanamsa. */
export function getLagnaNirayana(
  dateObj: Date,
  latitude: number,
  longitude: number,
  ayanamsaSystem = 'LAHIRI'
): number {
  const time = new AstroTime(dateObj);
  const observer = new Observer(latitude, longitude, 0);
  const T = time.tt / 36525.0;
  const ayanamsa = getAyanamsaFromTime(time, ayanamsaSystem);

  const gmst = SiderealTime(time);
  const lst = (gmst + observer.longitude / 15.0) % 24.0;
  const lstRad = (lst * 15.0 * Math.PI) / 180.0;

  const oblRad = (getObliquityDegrees(T) * Math.PI) / 180.0;
  const latRad = (observer.latitude * Math.PI) / 180.0;

  const lagnaSayana =
    (Math.atan2(
      Math.cos(lstRad),
      -(Math.sin(lstRad) * Math.cos(oblRad) + Math.tan(latRad) * Math.sin(oblRad))
    ) *
      180.0) /
    Math.PI;

  return toNirayana(normalizeAngle(lagnaSayana), ayanamsa);
}

/**
 * Full planetary position map for a UTC date + observer coordinates.
 * Supports configurable ayanamsa (default Lahiri) and coordinate frame (default Geocentric).
 */
export function getPlanetaryPositions(
  dateObj: Date,
  latitude: number,
  longitude: number,
  options?: { ayanamsa?: string; observerFrame?: string }
): PlanetaryPositions {
  const ayanamsaSystem = options?.ayanamsa || 'LAHIRI';
  const observerFrame = normalizeCalculationFrame(options?.observerFrame);

  const time = new AstroTime(dateObj);
  const observer = new Observer(latitude, longitude, 0);

  const T = time.tt / 36525.0;
  const ayanamsa = getAyanamsaFromTime(time, ayanamsaSystem);

  const lagnaNirayana = getLagnaNirayana(dateObj, latitude, longitude, ayanamsaSystem);
  const rahuNirayana = toNirayana(getRahuSayana(T), ayanamsa);
  const ketuNirayana = toNirayana(getRahuSayana(T) + 180.0, ayanamsa);

  const positions: PlanetaryPositions = {};

  positions['lagna'] = {
    name: 'लग्न',
    ...getDetails(lagnaNirayana, true),
    rashiNum: Math.floor(lagnaNirayana / DEG_PER_RASHI) + 1,
  };
  // Capitalised aliases must carry the same degree data as the lowercase
  // entries: shadbala reads positions['Sun'].nirayana and positions['Jupiter']
  // .rashi, so zeroed placeholders silently produced a wrong bala.
  positions['Ascendant'] = {
    name: 'लग्न',
    ...getDetails(lagnaNirayana, true),
    rashiNum: Math.floor(lagnaNirayana / DEG_PER_RASHI) + 1,
  };

  for (const p of PLANETS) {
    const ecl = getBodyEcliptic(p.obj, time, observer, observerFrame);
    const nirayana = toNirayana(ecl.elon, ayanamsa);
    const details = getDetails(nirayana, true);
    positions[p.id.toLowerCase()] = { name: p.name, ...details };
    positions[p.id] = {
      name: p.name,
      ...getDetails(nirayana, false),
      rashiNum: details.rashi,
    };
  }

  positions['rahu'] = { name: 'राहु', ...getDetails(rahuNirayana, true) };
  positions['Rahu'] = {
    name: 'राहु',
    ...getDetails(rahuNirayana, true),
    rashiNum: Math.floor(rahuNirayana / DEG_PER_RASHI) + 1,
  };

  positions['ketu'] = { name: 'केतु', ...getDetails(ketuNirayana, true) };
  positions['Ketu'] = {
    name: 'केतु',
    ...getDetails(ketuNirayana, true),
    rashiNum: Math.floor(ketuNirayana / DEG_PER_RASHI) + 1,
  };

  return positions;
}