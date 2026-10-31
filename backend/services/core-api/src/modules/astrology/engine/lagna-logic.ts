/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Shubh Lagna Interval Finder
 * Ported from astrology-api reference: functions/utils/lagnaLogic.js
 */

import { getPlanetaryPositions, PlanetaryPositions } from './astro-logic';

export interface ShubhLagnaInterval {
  lagnaRashi: number;
  startTime: string;
  endTime: string;
}

const MALEFICS = ['Sun', 'Mars', 'Saturn'];

function rashiOf(positions: PlanetaryPositions, key: string): number {
  return positions[key]?.rashiNum ?? 0;
}

function houseFromLagna(planetRashi: number, lagnaRashi: number): number {
  let house = planetRashi - lagnaRashi + 1;
  if (house <= 0) house += 12;
  return house;
}

/** Finds Shubh (7th/8th house free of malefics) Lagna intervals for a date. */
export function findShubhLagnasForDate(
  dateStr: string,
  lat: number,
  lon: number
): ShubhLagnaInterval[] {
  const intervals: Array<{ time: string; lagnaRashi: number }> = [];
  const baseDate = new Date(dateStr);

  for (let hour = 0; hour < 24; hour++) {
    for (let min = 0; min < 60; min += 30) {
      const checkTime = new Date(baseDate);
      checkTime.setUTCHours(hour, min, 0, 0);

      const positions = getPlanetaryPositions(checkTime, lat, lon);
      const lagnaRashi = Math.floor(positions['lagna'].nirayana / 30) + 1;

      let isShubh = true;
      for (const p of MALEFICS) {
        const house = houseFromLagna(rashiOf(positions, p), lagnaRashi);
        if (house === 7 || house === 8) isShubh = false;
      }

      const rahuHouse = houseFromLagna(rashiOf(positions, 'Rahu'), lagnaRashi);
      const ketuHouse = houseFromLagna(rashiOf(positions, 'Ketu'), lagnaRashi);
      if (rahuHouse === 7 || rahuHouse === 8) isShubh = false;
      if (ketuHouse === 7 || ketuHouse === 8) isShubh = false;

      if (isShubh) {
        intervals.push({
          time: checkTime.toISOString().split('T')[1].substring(0, 5) + ' UTC',
          lagnaRashi,
        });
      }
    }
  }

  const formatted: ShubhLagnaInterval[] = [];
  if (intervals.length > 0) {
    let currentGroup = [intervals[0]];

    for (let i = 1; i < intervals.length; i++) {
      const prev = currentGroup[currentGroup.length - 1].time.split(' ')[0].split(':').map(Number);
      const curr = intervals[i].time.split(' ')[0].split(':').map(Number);
      const prevTotalMins = prev[0] * 60 + prev[1];
      const currTotalMins = curr[0] * 60 + curr[1];

      const isContiguous = currTotalMins - prevTotalMins === 30;

      if (intervals[i].lagnaRashi === currentGroup[0].lagnaRashi && isContiguous) {
        currentGroup.push(intervals[i]);
      } else {
        formatted.push({
          lagnaRashi: currentGroup[0].lagnaRashi,
          startTime: currentGroup[0].time,
          endTime: currentGroup[currentGroup.length - 1].time,
        });
        currentGroup = [intervals[i]];
      }
    }
    if (currentGroup.length > 0) {
      formatted.push({
        lagnaRashi: currentGroup[0].lagnaRashi,
        startTime: currentGroup[0].time,
        endTime: currentGroup[currentGroup.length - 1].time,
      });
    }
  }

  return formatted;
}