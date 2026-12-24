/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Advanced Muhurta, Choghadiya & Hora Service
 * Day/Night Choghadiya, Planetary Horas & Shubh-Ashubh Muhurta Windows.
 * Rule 12 compliant: Sub-250 lines modular service.
 */

import { SearchRiseSet, Observer, Body, AstroTime } from 'astronomy-engine';
import { localToUTC } from './engine/astro-engine-core';
import {
  calculateChoghadiya,
  calculateHoras,
  calculateShubhAshubhTimings,
  ChoghadiyaSlot,
  PlanetaryHoraSlot,
  ShubhAshubhTimings,
} from './engine/muhurat-advanced-logic';

export interface MuhurtaAdvancedInput {
  year: number;
  month: number;
  day: number;
  timezoneOffset?: number;
  latitude?: number;
  longitude?: number;
}

export interface MuhurtaAdvancedResponse {
  date: string;
  sunrise: string;
  sunset: string;
  timings: ShubhAshubhTimings;
  dayChoghadiya: ChoghadiyaSlot[];
  nightChoghadiya: ChoghadiyaSlot[];
  horas: PlanetaryHoraSlot[];
}

export function calculateAdvancedMuhurtaService(input: MuhurtaAdvancedInput): MuhurtaAdvancedResponse {
  const {
    year, month, day,
    timezoneOffset = 5.5,
    latitude = 28.6139,
    longitude = 77.209,
  } = input;

  const dateObj = localToUTC(year, month, day, 6, 0, timezoneOffset);
  const obs = new Observer(latitude, longitude, 0);
  // Use requested local calendar weekday (safe for all UTC offsets including +9/+10)
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();

  // Find exact sunrise, sunset, and next sunrise using Astronomy-Engine (catch polar extremes)
  const startTime = new AstroTime(new Date(dateObj.getTime() - 6 * 3600000));
  let rise: AstroTime | null = null;
  let set: AstroTime | null = null;
  let nextRise: AstroTime | null = null;
  try {
    rise = SearchRiseSet(Body.Sun, obs, 1, startTime, 1.0);
    set = SearchRiseSet(Body.Sun, obs, -1, startTime, 1.0);
    const nextStart = new AstroTime(new Date(startTime.date.getTime() + 24 * 3600000));
    nextRise = SearchRiseSet(Body.Sun, obs, 1, nextStart, 1.0);
  } catch {
    rise = null;
    set = null;
    nextRise = null;
  }

  const sunriseMs = rise ? rise.date.getTime() : dateObj.getTime();
  const sunsetMs = set ? set.date.getTime() : sunriseMs + 12 * 3600000;
  const nextSunriseMs = nextRise ? nextRise.date.getTime() : sunriseMs + 24 * 3600000;

  const { dayChoghadiya, nightChoghadiya } = calculateChoghadiya(
    sunriseMs, sunsetMs, nextSunriseMs, weekday
  );
  const horas = calculateHoras(sunriseMs, sunsetMs, nextSunriseMs, weekday);
  const timings = calculateShubhAshubhTimings(sunriseMs, sunsetMs, weekday);

  return {
    date: `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
    sunrise: new Date(sunriseMs).toISOString(),
    sunset: new Date(sunsetMs).toISOString(),
    timings,
    dayChoghadiya,
    nightChoghadiya,
    horas,
  };
}
