/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Core Astronomy Engine Helpers
 * Ported from astrology-api reference: functions/utils/astroEngineCore.js
 * Zero vendor lock-in: pure astronomy-engine (open-source) calculations only.
 * NOTE: The reference fetched elevation from open-meteo; per Rule 03 the
 * module is fully self-contained — topocentric observer uses elevation 0.
 */

import * as Astronomy from 'astronomy-engine';
import { RAHU_MEAN, OBLIQUITY } from './constants';
import {
  getAyanamsaFromTime,
  getAyanamsaInfo,
  getBodyEcliptic,
  getEclipticOfDate,
  normalizeAyanamsaKey,
  normalizeCalculationFrame,
} from './ayanamsa-logic';

export {
  getAyanamsaFromTime,
  getAyanamsaInfo,
  getBodyEcliptic,
  getEclipticOfDate,
  normalizeAyanamsaKey,
  normalizeCalculationFrame,
};

export function normalizeAngle(angle: number): number {
  let result = ((angle % 360) + 360) % 360;
  if (result >= 360) result = 0;
  return result;
}

export function toNirayana(sayanaLon: number, ayanamsa: number): number {
  return normalizeAngle(sayanaLon - ayanamsa);
}

/** Lahiri ayanamsa approximation for a JS Date (reference-port formula). */
export function getLahiriAyanamsa(date: Date, system = 'LAHIRI'): number {
  const time = new Astronomy.AstroTime(date);
  return getAyanamsaFromTime(time, system);
}

export function getObliquityDegrees(T: number): number {
  return (
    OBLIQUITY.a0 + OBLIQUITY.a1 * T + OBLIQUITY.a2 * T * T + OBLIQUITY.a3 * T * T * T
  );
}

/** Mean Rahu (sayana) longitude in degrees for a given Julian centuries value. */
export function getRahuSayana(T: number): number {
  const lon =
    RAHU_MEAN.a0 + RAHU_MEAN.a1 * T + RAHU_MEAN.a2 * T * T + RAHU_MEAN.a3 * T * T * T;
  return normalizeAngle(lon);
}

/** Parses IST (Asia/Kolkata, fixed +5:30) wall-clock components into UTC Date. */
export function parseISTtoUTC(
  year: number,
  month: number,
  day: number,
  hour = 0,
  minute = 0,
  second = 0
): Date {
  const istTime = new Date(Date.UTC(year, month - 1, day, hour, minute, second));
  return new Date(istTime.getTime() - 5.5 * 60 * 60 * 1000);
}

/** Converts local wall-clock input with a numeric tz offset (hours) to UTC. */
export function localToUTC(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  timezoneOffset: number
): Date {
  const tzHours = Math.floor(timezoneOffset);
  const tzMinutes = Math.round((timezoneOffset - tzHours) * 60);
  return new Date(Date.UTC(year, month - 1, day, hour - tzHours, minute - tzMinutes, 0));
}

export function formatResponseTimestamps(utcDate: Date): {
  timestampUTC: string;
  timestampIST: string;
} {
  const istString = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  }).format(utcDate);
  return { timestampUTC: utcDate.toISOString(), timestampIST: istString };
}

/** Topocentric sidereal (Lahiri nirayana) longitude of a body. */
export function getTopocentricSiderealLongitude(
  body: Astronomy.Body,
  date: Date,
  observer: Astronomy.Observer
): number {
  const time = new Astronomy.AstroTime(date);
  const ecl = getEclipticOfDate(body, time, observer, 'topocentric');
  const ayanamsa = getLahiriAyanamsa(date);
  return normalizeAngle(ecl.elon - ayanamsa);
}

/** Nirayana (sidereal) lagna from an AstroTime + Observer (astro.js reference path). */
export function getLagnaNirayanaFromTime(
  time: Astronomy.AstroTime,
  observer: Astronomy.Observer,
  ayanamsaSystem = 'LAHIRI'
): number {
  const T = time.tt / 36525.0;
  const ayanamsa = getAyanamsaFromTime(time, ayanamsaSystem);

  const gmst = Astronomy.SiderealTime(time);
  const lst = (gmst + observer.longitude / 15.0) % 24.0;
  const lstRad = (lst * 15.0 * Math.PI) / 180.0;

  const oblRad = (getObliquityDegrees(T) * Math.PI) / 180.0;
  const latRad = (observer.latitude * Math.PI) / 180.0;

  const lagnaSayana = normalizeAngle(
    (Math.atan2(
      Math.cos(lstRad),
      -(Math.sin(lstRad) * Math.cos(oblRad) + Math.tan(latRad) * Math.sin(oblRad))
    ) *
      180.0) /
      Math.PI
  );

  return toNirayana(lagnaSayana, ayanamsa);
}

/** Nirayana (sidereal) Midheaven (MC / 10th cusp) from AstroTime + Observer. */
export function getMcNirayanaFromTime(
  time: Astronomy.AstroTime,
  observer: Astronomy.Observer,
  ayanamsaSystem = 'LAHIRI'
): number {
  const T = time.tt / 36525.0;
  const ayanamsa = getAyanamsaFromTime(time, ayanamsaSystem);
  const gmst = Astronomy.SiderealTime(time);
  const lst = (gmst + observer.longitude / 15.0) % 24.0;
  const ramcRad = (lst * 15.0 * Math.PI) / 180.0;
  const oblRad = (getObliquityDegrees(T) * Math.PI) / 180.0;
  let mcSayana = (Math.atan2(Math.sin(ramcRad), Math.cos(ramcRad) * Math.cos(oblRad)) * 180.0) / Math.PI;
  if (mcSayana < 0) mcSayana += 360.0;
  return toNirayana(mcSayana, ayanamsa);
}

/** Has a body crossed a target longitude between two readings (funnel search). */
export function hasCrossedTarget(
  prevLon: number,
  currLon: number,
  targetDegree: number
): boolean {
  if (prevLon <= targetDegree && currLon > targetDegree && currLon - prevLon < 180) {
    return true;
  }
  if (prevLon > 300 && currLon < 60) {
    const normalizedCurr = currLon + 360;
    const normalizedTarget = targetDegree === 0 ? 360 : targetDegree;
    if (prevLon <= normalizedTarget && normalizedCurr > normalizedTarget) return true;
  }
  return false;
}

/** Day → hour → minute → second funnel search for an exact crossing time. */
export function funnelSearch(
  startDate: Date,
  checkConditionFn: (current: Date, previous: Date) => boolean,
  maxDaysToSearch = 366
): Date | null {
  let currentDate = new Date(startDate.getTime());
  let previousDate = new Date(startDate.getTime());
  let targetCrossed = false;

  let daysSearched = 0;
  while (!targetCrossed && daysSearched < maxDaysToSearch) {
    previousDate = new Date(currentDate.getTime());
    currentDate.setUTCDate(currentDate.getUTCDate() + 1);
    if (checkConditionFn(currentDate, previousDate)) {
      targetCrossed = true;
      break;
    }
    daysSearched++;
  }
  if (!targetCrossed) return null;

  currentDate = new Date(previousDate.getTime());
  targetCrossed = false;
  // Exactly 24 one-hour steps stay inside the day bracket found above. A
  // 25th step would search outside it and can return a time in the next day.
  for (let i = 0; i < 24; i++) {
    previousDate = new Date(currentDate.getTime());
    currentDate.setUTCHours(currentDate.getUTCHours() + 1);
    if (checkConditionFn(currentDate, previousDate)) {
      targetCrossed = true;
      break;
    }
  }

  currentDate = new Date(previousDate.getTime());
  targetCrossed = false;
  // Exactly 60 one-minute steps stay inside the hour bracket.
  for (let i = 0; i < 60; i++) {
    previousDate = new Date(currentDate.getTime());
    currentDate.setUTCMinutes(currentDate.getUTCMinutes() + 1);
    if (checkConditionFn(currentDate, previousDate)) {
      targetCrossed = true;
      break;
    }
  }

  currentDate = new Date(previousDate.getTime());
  targetCrossed = false;
  // Exactly 60 one-second steps stay inside the minute bracket.
  for (let i = 0; i < 60; i++) {
    previousDate = new Date(currentDate.getTime());
    currentDate.setUTCSeconds(currentDate.getUTCSeconds() + 1);
    if (checkConditionFn(currentDate, previousDate)) {
      targetCrossed = true;
      break;
    }
  }

  return currentDate;
}
