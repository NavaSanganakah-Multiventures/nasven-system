/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Weather / Sapt Nadi Service Wrappers
 * Ported from astrology-api reference: weather/rain.js and weather/saptnadi.js
 */

import { predictLocalWeather, RainPrediction } from './engine/weather-logic';
import { getCompleteSaptNadi, SaptNadiPlanetRow } from './engine/saptnadi-logic';

export interface RainInput {
  dateIST: string;
  lat?: number;
  lon?: number;
  latitude?: number;
  longitude?: number;
}

export function calculateRainPrediction(input: RainInput): RainPrediction {
  if (!input.dateIST) {
    throw new Error('Missing required parameter: dateIST (e.g., "25/06/2026, 12:00:00 PM")');
  }
  const lat = input.lat || input.latitude || 0;
  const lon = input.lon || input.longitude || 0;
  return predictLocalWeather(input.dateIST, lat, lon);
}

export function calculateSaptNadi(input: { dateIST: string }): {
  dateIST: string;
  planets: SaptNadiPlanetRow[];
} {
  if (!input.dateIST) {
    throw new Error('Missing required parameter: dateIST (e.g., "25/06/2026, 12:00:00 PM")');
  }
  return getCompleteSaptNadi(input.dateIST);
}