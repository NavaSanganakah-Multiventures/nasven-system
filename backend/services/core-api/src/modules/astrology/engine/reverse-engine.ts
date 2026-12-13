/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Reverse Engine (Nashta Jataka). Ported from reverse.js
 */

import { AstroTime, Observer } from 'astronomy-engine';
import {
  angularDistance,
  getBodyLongitude,
  matchesTarget,
  scanMoonHours,
  scanDailyHours,
  SearchContext,
} from './reverse-scan';

export interface ReverseCriteria {
  targetDegrees?: Record<string, number>;
  targetRashis?: Record<string, number>;
  targetNakshatras?: Record<string, number>;
  targetPadas?: Record<string, number>;
}

export interface ReverseMatch {
  matchedDate: string;
  accuracy: string;
}

export interface ReverseResult {
  matches?: ReverseMatch[];
  totalFound?: number;
  error?: string;
}

const DAILY_BODIES = ['sun', 'mars', 'mercury', 'jupiter', 'venus', 'saturn', 'rahu', 'ketu'];

export function findDateFromCriteria(
  criteria: ReverseCriteria,
  startYear: number,
  endYear: number,
  lat = 0,
  lon = 0,
  customMargin: number | null = null
): ReverseResult {
  if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lon) || lon < -180 || lon > 180) {
    return { error: 'Invalid geographic coordinates.' };
  }
  const MARGIN = customMargin !== null ? customMargin : 1.0;
  if (!Number.isFinite(MARGIN) || MARGIN < 0 || MARGIN > 180) {
    return { error: 'Invalid degree search margin.' };
  }
  if (
    !Number.isInteger(startYear) ||
    !Number.isInteger(endYear) ||
    startYear < 1 ||
    endYear > 9999 ||
    endYear < startYear ||
    endYear - startYear > 100
  ) {
    return { error: 'Year range must be within 1..9999 and span at most 100 years.' };
  }
  const observer = new Observer(lat, lon, 0);
  const DAILY_MARGIN = Math.max(MARGIN, 2.0);

  const isRashiSearch = !!criteria.targetRashis;
  const isNakshatraSearch = !!criteria.targetNakshatras;
  const target = criteria.targetRashis || criteria.targetNakshatras || criteria.targetDegrees;

  if (!target || Object.keys(target).length === 0) {
    return {
      error:
        'Must provide either targetDegrees, targetRashis, or targetNakshatras with at least one planet or lagna.',
    };
  }

  const ctx: SearchContext = {
    target,
    isRashiSearch,
    isNakshatraSearch,
    targetPadas: criteria.targetPadas,
    observer,
    MARGIN,
    DAILY_MARGIN,
    targetDailyBodies: DAILY_BODIES.filter((b) => target[b] !== undefined),
    matches: [],
    accuracyLabel: isRashiSearch
      ? 'Exact Rashi match started'
      : isNakshatraSearch
        ? (criteria.targetPadas && Object.keys(criteria.targetPadas).length > 0 ? 'Exact Nakshatra & Pada match' : 'Exact Nakshatra match started')
        : `Within ${MARGIN} degree margin`,
    currentlyInMatchPeriod: false,
  };

  const endDate = new Date(Date.UTC(endYear + 1, 0, 1, 0, 0, 0));
  let currentDate = new Date(Date.UTC(startYear, 0, 1, 0, 0, 0));

  // Hard wall-clock deadline (audit 2026-12-13): the scan is synchronous CPU
  // work on the request path; without a bound one guest request could pin
  // the event loop for minutes. Checked once per day-step (a single day's
  // funnel scan is milliseconds), so legitimate short searches still finish.
  const deadlineMs = Date.now() + 10_000;

  while (currentDate < endDate) {
    if (Date.now() > deadlineMs) {
      return { error: 'Search time limit exceeded. Narrow the year range and try again.' };
    }
    const time = new AstroTime(currentDate);
    let dayMatch = true;

    for (const key of ctx.targetDailyBodies) {
      const lon = getBodyLongitude(key, time, observer);
      if (!matchesTarget(ctx, key, lon, DAILY_MARGIN)) {
        dayMatch = false;
        break;
      }
    }

    if (dayMatch) {
      const hourScanMoonLagna = target.moon !== undefined || target.lagna !== undefined;
      const degreeOnlyScan = !isRashiSearch && !isNakshatraSearch;

      if (hourScanMoonLagna) {
        scanMoonHours(ctx, currentDate);
      } else if (degreeOnlyScan) {
        scanDailyHours(ctx, currentDate);
      } else if (!ctx.currentlyInMatchPeriod) {
        ctx.matches.push({ matchedDate: new Date(currentDate).toISOString(), accuracy: ctx.accuracyLabel });
        ctx.currentlyInMatchPeriod = true;
      }
    } else {
      ctx.currentlyInMatchPeriod = false;
    }

    currentDate.setUTCDate(currentDate.getUTCDate() + 1);
  }

  if (ctx.matches.length === 0) {
    return { error: `No matches found between ${startYear} and ${endYear}.` };
  }
  return { matches: ctx.matches.slice(0, 10), totalFound: ctx.matches.length };
}

export { angularDistance };