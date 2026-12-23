/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Lal Kitab House Service
 * Ported from astrology-api reference: functions/api/lalkitab.js
 */

import { parseISTtoUTC, localToUTC } from './engine/astro-engine-core';
import { getPlanetaryPositions } from './engine/astro-logic';

export interface LalKitabInput {
  year?: number;
  month?: number;
  day?: number;
  hour?: number;
  minute?: number;
  timezoneOffset?: number;
  latitude?: number;
  lon?: number;
  lat?: number;
  longitude?: number;
  dateIST?: string;
}

export interface LalKitabResult {
  lagna: { house: number; rashi: number; name: string };
  planets: Record<string, { name: string; house: number; rashi: number }>;
}

const PLANET_KEYS = ['sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn', 'rahu', 'ketu'];

export function calculateLalKitab(input: LalKitabInput): LalKitabResult {
  const observerLat = input.latitude || input.lat || 0;
  const observerLon = input.longitude || input.lon || 0;

  let exactUTC: Date;
  if (input.dateIST) {
    const [datePart, timePart] = input.dateIST.split(', ');
    if (!datePart || !timePart) {
      throw new Error('Invalid dateIST format. Expected "DD/MM/YYYY, HH:MM:SS AM/PM".');
    }
    const [d, m, y] = datePart.split('/').map(Number);
    const [time, modifier] = timePart.split(' ');
    if (!time || !modifier || !d || !m || !y) {
      throw new Error('Invalid dateIST format. Expected "DD/MM/YYYY, HH:MM:SS AM/PM".');
    }
    const timeParts = time.split(':');
    if (timeParts.length < 2 || timeParts.length > 3) {
      throw new Error('Invalid dateIST time component.');
    }
    let h = Number(timeParts[0]);
    const min = Number(timeParts[1]);
    const s = timeParts[2] === undefined ? 0 : Number(timeParts[2]);
    if (![h, min, s].every(Number.isFinite)) {
      throw new Error('Invalid dateIST time component.');
    }
    const mod = modifier.toUpperCase();
    if (mod === 'PM' && h < 12) h += 12;
    if (mod === 'AM' && h === 12) h = 0;
    exactUTC = parseISTtoUTC(y, m, d, h, min, s);
  } else if (input.year && input.month && input.day) {
    // ?? not ||: midnight (hour 0 / minute 0) and a zero timezone offset are
    // valid values that || silently replaced with the noon/UTC defaults.
    exactUTC = localToUTC(
      input.year,
      input.month,
      input.day,
      input.hour ?? 12,
      input.minute ?? 0,
      input.timezoneOffset ?? 0
    );
  } else {
    throw new Error('Missing required date parameters (dateIST or year, month, day).');
  }

  const positions = getPlanetaryPositions(exactUTC, observerLat, observerLon);
  const lagnaRashi = positions.lagna.rashi;

  const lalKitabPlanets: Record<string, { name: string; house: number; rashi: number }> = {};

  for (const key of PLANET_KEYS) {
    const p = positions[key];
    if (!p) continue;
    const house = ((p.rashi - lagnaRashi + 12) % 12) + 1;
    lalKitabPlanets[key] = { name: p.name, house, rashi: house };
  }

  return {
    lagna: { house: 1, rashi: 1, name: 'लग्न' },
    planets: lalKitabPlanets,
  };
}