/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Reverse Engine Scan Helpers
 * Shared low-level astronomy helpers + hour/minute funnel scans.
 */

import { AstroTime, Observer, Equator, Ecliptic, SiderealTime, Body } from 'astronomy-engine';
import { normalizeAngle, getAyanamsaFromTime, getRahuSayana, getObliquityDegrees } from './astro-engine-core';
import { ReverseMatch } from './reverse-engine';

export const BODY_MAP: Record<string, Body> = {
  sun: Body.Sun,
  moon: Body.Moon,
  mars: Body.Mars,
  mercury: Body.Mercury,
  jupiter: Body.Jupiter,
  venus: Body.Venus,
  saturn: Body.Saturn,
};

export function angularDistance(deg1: number, deg2: number): number {
  const diff = Math.abs(deg1 - deg2) % 360;
  return diff > 180 ? 360 - diff : diff;
}

export function getRashi(longitude: number): number {
  return Math.floor(longitude / 30) + 1;
}

export function getNakshatra(longitude: number): number {
  return Math.floor(longitude / (360 / 27)) + 1;
}

export function getNakshatraPada(longitude: number): { nakshatra: number; pada: number } {
  const norm = normalizeAngle(longitude);
  const totalPada = Math.floor(norm / (360 / 108)) + 1;
  const nakshatra = Math.floor(norm / (360 / 27)) + 1;
  const pada = ((totalPada - 1) % 4) + 1;
  return { nakshatra, pada };
}

export function getNirayanaLongitude(body: Body, time: AstroTime, observer: Observer): number {
  const eq = Equator(body, time, observer, true, true);
  const ecl = Ecliptic(eq.vec);
  return normalizeAngle(ecl.elon - getAyanamsaFromTime(time));
}

export function getLagna(time: AstroTime, observer: Observer): number {
  const gmst = SiderealTime(time);
  const lst = (gmst + observer.longitude / 15.0) % 24.0;
  const lstRad = (lst * 15.0 * Math.PI) / 180.0;

  const T = time.tt / 36525.0;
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

  return normalizeAngle(lagnaSayana - getAyanamsaFromTime(time));
}

export function getBodyLongitude(key: string, time: AstroTime, observer: Observer): number {
  if (key === 'rahu' || key === 'ketu') {
    const T = time.tt / 36525.0;
    const rahuSayana = normalizeAngle(getRahuSayana(T));
    const ayanamsa = getAyanamsaFromTime(time);
    return key === 'rahu'
      ? normalizeAngle(rahuSayana - ayanamsa)
      : normalizeAngle(rahuSayana + 180.0 - ayanamsa);
  }
  return getNirayanaLongitude(BODY_MAP[key], time, observer);
}

export interface SearchContext {
  target: Record<string, number>;
  isRashiSearch: boolean;
  isNakshatraSearch: boolean;
  targetPadas?: Record<string, number>;
  observer: Observer;
  MARGIN: number;
  DAILY_MARGIN: number;
  targetDailyBodies: string[];
  matches: ReverseMatch[];
  accuracyLabel: string;
  currentlyInMatchPeriod: boolean;
}

export function matchesTarget(ctx: SearchContext, key: string, lon: number, margin: number): boolean {
  const { target, isRashiSearch, isNakshatraSearch } = ctx;
  if (isRashiSearch) return getRashi(lon) === target[key];
  if (isNakshatraSearch) {
    if (getNakshatra(lon) !== target[key]) return false;
    if (ctx.targetPadas && ctx.targetPadas[key] !== undefined) {
      const { pada } = getNakshatraPada(lon);
      if (pada !== ctx.targetPadas[key]) return false;
    }
    return true;
  }
  return angularDistance(lon, target[key]) <= margin;
}

/** Minute-level scan for lagna within one hour window. */
export function scanLagnaMinutes(ctx: SearchContext, hourSearchDate: Date): boolean {
  let minSearchDate = new Date(hourSearchDate);
  const minSearchEndDate = new Date(hourSearchDate);
  minSearchEndDate.setUTCMinutes(minSearchEndDate.getUTCMinutes() + 60);
  let hourHasLagnaMatch = false;

  while (minSearchDate < minSearchEndDate) {
    const minTime = new AstroTime(minSearchDate);
    const lagnaLon = getLagna(minTime, ctx.observer);

    if (matchesTarget(ctx, 'lagna', lagnaLon, ctx.MARGIN)) {
      hourHasLagnaMatch = true;
      if (!ctx.currentlyInMatchPeriod) {
        ctx.matches.push({ matchedDate: new Date(minSearchDate).toISOString(), accuracy: ctx.accuracyLabel });
        ctx.currentlyInMatchPeriod = true;
      }
    } else {
      ctx.currentlyInMatchPeriod = false;
    }
    minSearchDate.setUTCMinutes(minSearchDate.getUTCMinutes() + 5);
  }
  if (!hourHasLagnaMatch) ctx.currentlyInMatchPeriod = false;
  return hourHasLagnaMatch;
}

/** Hour-level scan for Moon (+ optional lagna) across one day. */
export function scanMoonHours(ctx: SearchContext, currentDate: Date): boolean {
  let hourSearchDate = new Date(currentDate);
  const hourSearchEndDate = new Date(currentDate);
  hourSearchEndDate.setUTCHours(hourSearchEndDate.getUTCHours() + 24);
  let dayHasExactMatch = false;

  while (hourSearchDate < hourSearchEndDate) {
    const hourTime = new AstroTime(hourSearchDate);

    let moonMatch = true;
    if (ctx.target.moon !== undefined) {
      const moonLon = getNirayanaLongitude(Body.Moon, hourTime, ctx.observer);
      moonMatch = matchesTarget(ctx, 'moon', moonLon, ctx.MARGIN);
    }

    if (moonMatch) {
      if (ctx.target.lagna !== undefined) {
        if (scanLagnaMinutes(ctx, hourSearchDate)) dayHasExactMatch = true;
      } else {
        dayHasExactMatch = true;
        if (!ctx.currentlyInMatchPeriod) {
          ctx.matches.push({ matchedDate: new Date(hourSearchDate).toISOString(), accuracy: ctx.accuracyLabel });
          ctx.currentlyInMatchPeriod = true;
        }
      }
    } else {
      ctx.currentlyInMatchPeriod = false;
    }

    hourSearchDate.setUTCHours(hourSearchDate.getUTCHours() + 1);
  }

  if (!dayHasExactMatch) ctx.currentlyInMatchPeriod = false;
  return dayHasExactMatch;
}

/** Hour-level degree scan for daily bodies only (degree search). */
export function scanDailyHours(ctx: SearchContext, currentDate: Date): boolean {
  let hourSearchDate = new Date(currentDate);
  const hourSearchEndDate = new Date(currentDate);
  hourSearchEndDate.setUTCHours(hourSearchEndDate.getUTCHours() + 24);
  let dayHasExactMatch = false;

  while (hourSearchDate < hourSearchEndDate) {
    const hourTime = new AstroTime(hourSearchDate);
    let hourMatch = true;

    for (const key of ctx.targetDailyBodies) {
      const lon = getBodyLongitude(key, hourTime, ctx.observer);
      if (angularDistance(lon, ctx.target[key]) > ctx.MARGIN) {
        hourMatch = false;
        break;
      }
    }

    if (hourMatch) {
      dayHasExactMatch = true;
      if (!ctx.currentlyInMatchPeriod) {
        ctx.matches.push({
          matchedDate: new Date(hourSearchDate).toISOString(),
          accuracy: `Exact Ansh matched within ${ctx.MARGIN} degree margin`,
        });
        ctx.currentlyInMatchPeriod = true;
      }
    } else {
      ctx.currentlyInMatchPeriod = false;
    }
    hourSearchDate.setUTCHours(hourSearchDate.getUTCHours() + 1);
  }
  if (!dayHasExactMatch) ctx.currentlyInMatchPeriod = false;
  return dayHasExactMatch;
}