/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Vivah Muhurat Service
 * Ported from astrology-api reference: functions/utils/muhuratLogic.js
 */

import { localToUTC } from './engine/astro-engine-core';
import { getPlanetaryPositions } from './engine/astro-logic';
import { getRashiFromName } from './engine/name-to-rashi';
import { findShubhLagnasForDate } from './engine/lagna-logic';
import {
  checkKharmas,
  checkCombustion,
  checkNakshatra,
  checkTithi,
  checkBhadra,
  checkTribalShuddhi,
} from './engine/muhurat-logic';

export interface MuhuratDetails {
  rashiNum?: number;
  name?: string;
  year?: number;
  month?: number;
  day?: number;
  hour?: number;
  minute?: number;
  timezoneOffset?: number;
  latitude?: number;
  longitude?: number;
}

export interface MuhuratDay {
  date: string;
  score: number;
  color: 'Red' | 'Yellow' | 'Green';
  tithi: string;
  nakshatra: string;
  reasons: string[];
  shubhLagnas: Array<{ lagnaRashi: number; startTime: string; endTime: string }>;
  isRecommended: boolean;
}

const CHECK_HOURS = [0, 6, 12, 18];
const MAX_DAYS = 180;

function resolveRashi(details: MuhuratDetails, lat: number, lon: number): number {
  let rashi = details.rashiNum;
  if (!rashi && details.year && details.month && details.day) {
    // ?? not ||: midnight (hour 0), minute 0 and zero offset/coords are valid values
    const time = localToUTC(
      details.year,
      details.month,
      details.day,
      details.hour ?? 12,
      details.minute ?? 0,
      details.timezoneOffset ?? 0
    );
    const positions = getPlanetaryPositions(time, details.latitude ?? lat, details.longitude ?? lon);
    rashi = positions['Moon'].rashiNum;
  }
  if (!rashi) {
    rashi = getRashiFromName(details.name || '').rashiNum;
  }
  return rashi;
}

export function calculateVivahMuhurat(
  boyDetails: MuhuratDetails,
  girlDetails: MuhuratDetails,
  startDateStr: string,
  endDateStr: string,
  lat: number,
  lon: number
): MuhuratDay[] {
  const startDate = new Date(startDateStr);
  const endDate = new Date(endDateStr);

  if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
    throw new Error('Invalid start or end date.');
  }
  if (endDate < startDate) {
    throw new Error('End date cannot be before start date.');
  }

  const diffDays = Math.ceil(Math.abs(endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));
  const actualEndDate =
    diffDays > MAX_DAYS ? new Date(startDate.getTime() + (MAX_DAYS - 1) * 24 * 60 * 60 * 1000) : endDate;

  const boyRashi = resolveRashi(boyDetails, lat, lon);
  const girlRashi = resolveRashi(girlDetails, lat, lon);

  const results: MuhuratDay[] = [];
  let currentDate = new Date(startDate);

  while (currentDate <= actualEndDate) {
    let dailyScore = 0;
    let color: 'Red' | 'Yellow' | 'Green' = 'Red';
    const rejectReasons = new Set<string>();
    const acceptReasons = new Set<string>();

    let isAnyTimeShubh = false;
    let bestTribalScore = 0;
    let finalTithi = '';
    let finalNakshatra = '';

    for (const hour of CHECK_HOURS) {
      const checkDate = new Date(currentDate);
      checkDate.setUTCHours(hour, 0, 0, 0);

      const positions = getPlanetaryPositions(checkDate, lat, lon);
      const sun = positions['sun'];
      const moon = positions['moon'];
      const jup = positions['jupiter'];
      const ven = positions['venus'];

      const kharmas = checkKharmas(sun.nirayana);
      const combustion = checkCombustion(sun.nirayana, jup.nirayana, ven.nirayana);
      const nakshatra = checkNakshatra(moon.nirayana);
      const tithi = checkTithi(sun.nirayana, moon.nirayana);
      const bhadra = checkBhadra(sun.nirayana, moon.nirayana);
      const tribal = checkTribalShuddhi(boyRashi, girlRashi, sun.rashi, jup.rashi, moon.rashi);

      finalTithi = tithi.tithiName;
      finalNakshatra = nakshatra.nakshatraName;

      const currentRejectReasons: string[] = [];
      if (kharmas.isKharmas) currentRejectReasons.push(kharmas.reason);
      if (combustion.isAst) currentRejectReasons.push(combustion.reason);
      if (!tithi.isShubh) currentRejectReasons.push(tithi.reason);
      if (bhadra.isBhadra) currentRejectReasons.push(bhadra.reason);
      if (!nakshatra.isShubh) currentRejectReasons.push(nakshatra.reason);
      if (!tribal.isBoyMoonShubh) currentRejectReasons.push('वर का चंद्र गोचर अशुभ है');
      if (!tribal.isGirlMoonShubh) currentRejectReasons.push('कन्या का चंद्र गोचर अशुभ है');

      if (currentRejectReasons.length === 0) {
        isAnyTimeShubh = true;
        bestTribalScore = Math.max(bestTribalScore, tribal.score);
        acceptReasons.add(tithi.reason);
        acceptReasons.add(nakshatra.reason);
        tribal.details.forEach((d) => acceptReasons.add(d));
      } else {
        currentRejectReasons.forEach((r) => rejectReasons.add(r));
      }
    }

    if (!isAnyTimeShubh) {
      dailyScore = 40 - rejectReasons.size * 10;
      if (dailyScore < 0) dailyScore = 0;
      color = 'Red';
    } else {
      dailyScore = 40 + bestTribalScore;
      if (dailyScore > 100) dailyScore = 100;
      color = dailyScore >= 80 ? 'Green' : 'Yellow';
      rejectReasons.clear();
    }

    let lagnaTimings: Array<{ lagnaRashi: number; startTime: string; endTime: string }> = [];
    const isoDate = currentDate.toISOString().split('T')[0];
    if (color !== 'Red') {
      lagnaTimings = findShubhLagnasForDate(isoDate, lat, lon);
    }

    results.push({
      date: isoDate,
      score: dailyScore,
      color,
      tithi: finalTithi,
      nakshatra: finalNakshatra,
      reasons: rejectReasons.size > 0 ? Array.from(rejectReasons) : Array.from(acceptReasons),
      shubhLagnas: lagnaTimings,
      isRecommended: color !== 'Red',
    });

    currentDate.setDate(currentDate.getDate() + 1);
  }

  return results;
}