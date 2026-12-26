/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Varga (Divisional Charts) Service
 * Ported from astrology-api reference: functions/api/varga.js
 */

import { AstroTime, Observer, Body } from 'astronomy-engine';
import {
  localToUTC,
  normalizeAngle,
  normalizeAyanamsaKey,
  normalizeCalculationFrame,
  toNirayana,
  getAyanamsaFromTime,
  getEclipticOfDate,
  getRahuSayana,
  getLagnaNirayanaFromTime,
} from './engine/astro-engine-core';
import { calculateVarga, VARGA_DIVISIONS, VARGA_NAMES_HINDI, VargaResult } from './engine/varga-logic';

export interface VargaInput {
  year: number;
  month: number;
  day: number;
  hour?: number;
  minute?: number;
  timezoneOffset?: number;
  lat?: number;
  lon?: number;
  latitude?: number;
  longitude?: number;
  method?: string;
  ayanamsa?: string;
  observerType?: 'geocentric' | 'topocentric' | string;
  calculationMode?: 'geocentric' | 'topocentric' | string;
}

const BODIES: Array<{ key: string; name: string; id: Body }> = [
  { key: 'Sun', name: 'सूर्य', id: Body.Sun },
  { key: 'Moon', name: 'चंद्र', id: Body.Moon },
  { key: 'Mars', name: 'मंगल', id: Body.Mars },
  { key: 'Mercury', name: 'बुध', id: Body.Mercury },
  { key: 'Jupiter', name: 'गुरु', id: Body.Jupiter },
  { key: 'Venus', name: 'शुक्र', id: Body.Venus },
  { key: 'Saturn', name: 'शनि', id: Body.Saturn },
];

const ORDER = ['Ascendant', 'Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu'];

export interface VargaChart {
  vargaName: string;
  vargaNum: number;
  planets: Record<string, { name: string } & VargaResult>;
}

export function calculateVargas(input: VargaInput): Record<string, VargaChart> {
  const {
    year,
    month,
    day,
    hour = 12,
    minute = 0,
    timezoneOffset = 0,
    method = 'parashari',
  } = input;
  const lat = input.lat ?? input.latitude ?? 0;
  const lon = input.lon ?? input.longitude ?? 0;

  const dateObj = localToUTC(year, month, day, hour, minute, timezoneOffset);

  const astroTime = new AstroTime(dateObj);
  const observer = new Observer(lat, lon, 0);

  const T = astroTime.tt / 36525.0;
  const ayanamsaSystem = normalizeAyanamsaKey(input.ayanamsa);
  const calculationMode = normalizeCalculationFrame(
    input.calculationMode || input.observerType || 'topocentric'
  );
  const ayanamsa = getAyanamsaFromTime(astroTime, ayanamsaSystem);

  const nirayanaLongitudes: Record<string, { name: string; lon: number }> = {};
  nirayanaLongitudes['Ascendant'] = {
    name: 'लग्न',
    lon: getLagnaNirayanaFromTime(astroTime, observer, ayanamsaSystem),
  };

  for (const body of BODIES) {
    const ecl = getEclipticOfDate(body.id, astroTime, observer, calculationMode);
    nirayanaLongitudes[body.key] = { name: body.name, lon: toNirayana(ecl.elon, ayanamsa) };
  }

  const rahuNirayana = toNirayana(getRahuSayana(T), ayanamsa);
  nirayanaLongitudes['Rahu'] = { name: 'राहु', lon: rahuNirayana };
  nirayanaLongitudes['Ketu'] = { name: 'केतु', lon: normalizeAngle(rahuNirayana + 180) };

  const responseData: Record<string, VargaChart> = {};

  for (const varga of VARGA_DIVISIONS) {
    const vargaKey = `D${varga}`;
    responseData[vargaKey] = {
      vargaName: VARGA_NAMES_HINDI[varga],
      vargaNum: varga,
      planets: {},
    };

    for (const planetKey of ORDER) {
      const planetData = nirayanaLongitudes[planetKey];
      if (planetData && planetData.lon !== undefined) {
        const calc = calculateVarga(planetData.lon, varga, method);
        responseData[vargaKey].planets[planetKey] = { name: planetData.name, ...calc };
      }
    }
  }

  return responseData;
}