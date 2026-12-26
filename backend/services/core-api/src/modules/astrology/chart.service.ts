/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Kundli Chart SVG Service (North/South, D1 + Vargas)
 * Ported from astrology-api reference: functions/api/chart/svg.js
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
import { getPlanetaryPositions } from './engine/astro-logic';
import { calculateVarga } from './engine/varga-logic';
import { drawNorthIndianChart, drawSouthIndianChart, BhavCell } from './engine/chart-svg';

export interface ChartInput {
  year: number;
  month: number;
  day: number;
  hour?: number;
  minute?: number;
  timezoneOffset?: number;
  latitude?: number;
  longitude?: number;
  style?: 'north' | 'south';
  varga?: string;
  method?: string;
  ayanamsa?: string;
  observerType?: 'geocentric' | 'topocentric' | string;
  calculationMode?: 'geocentric' | 'topocentric' | string;
}

const D1_PLANET_KEYS = ['sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn', 'rahu', 'ketu'];

const V_BODIES: Array<{ key: string; name: string; id: Body }> = [
  { key: 'Sun', name: 'सूर्य', id: Body.Sun },
  { key: 'Moon', name: 'चंद्र', id: Body.Moon },
  { key: 'Mars', name: 'मंगल', id: Body.Mars },
  { key: 'Mercury', name: 'बुध', id: Body.Mercury },
  { key: 'Jupiter', name: 'गुरु', id: Body.Jupiter },
  { key: 'Venus', name: 'शुक्र', id: Body.Venus },
  { key: 'Saturn', name: 'शनि', id: Body.Saturn },
];

function buildBhavs(lagnaRashi: number): BhavCell[] {
  const bhavs: BhavCell[] = [];
  for (let i = 0; i < 12; i++) {
    bhavs.push({ rashi: ((lagnaRashi - 1 + i) % 12) + 1, planets: [] });
  }
  return bhavs;
}

function placePlanet(bhavs: BhavCell[], rashi: number, name: string): void {
  for (const bhav of bhavs) {
    if (bhav.rashi === rashi) {
      bhav.planets.push(name);
      return;
    }
  }
}

function buildD1Bhavs(
  dateObj: Date,
  latitude: number,
  longitude: number,
  options?: { ayanamsa?: string; observerFrame?: string }
): BhavCell[] {
  const planets = getPlanetaryPositions(dateObj, latitude, longitude, options);
  const bhavs = buildBhavs(planets['lagna'].rashi);

  for (const pKey of D1_PLANET_KEYS) {
    const p = planets[pKey];
    if (p) placePlanet(bhavs, p.rashi, p.name);
  }
  return bhavs;
}

function buildVargaBhavs(
  dateObj: Date,
  latitude: number,
  longitude: number,
  vargaNum: number,
  method: string,
  ayanamsaSystem: string,
  calculationMode: 'geocentric' | 'topocentric'
): BhavCell[] {
  const astroTime = new AstroTime(dateObj);
  const observer = new Observer(latitude, longitude, 0);

  const T = astroTime.tt / 36525.0;
  const ayanamsa = getAyanamsaFromTime(astroTime, ayanamsaSystem);

  const nirayanaLongitudes: Record<string, { name: string; lon: number }> = {};
  nirayanaLongitudes['Ascendant'] = { name: 'लग्न', lon: getLagnaNirayanaFromTime(astroTime, observer, ayanamsaSystem) };

  for (const body of V_BODIES) {
    const ecl = getEclipticOfDate(body.id, astroTime, observer, calculationMode);
    nirayanaLongitudes[body.key] = { name: body.name, lon: toNirayana(ecl.elon, ayanamsa) };
  }

  const rahuNirayana = toNirayana(getRahuSayana(T), ayanamsa);
  nirayanaLongitudes['Rahu'] = { name: 'राहु', lon: rahuNirayana };
  nirayanaLongitudes['Ketu'] = { name: 'केतु', lon: normalizeAngle(rahuNirayana + 180) };

  const vData: Record<string, { name: string; rashiNum: number }> = {};
  for (const pKey of ['Ascendant', 'Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu']) {
    const planetData = nirayanaLongitudes[pKey];
    if (planetData && planetData.lon !== undefined) {
      const calc = calculateVarga(planetData.lon, vargaNum, method);
      vData[pKey] = { name: planetData.name, rashiNum: calc.rashiNum || 1 };
    }
  }

  const lagnaPlanet = vData['Ascendant'];
  if (!lagnaPlanet) throw new Error(`Lagna not found in Varga response`);

  const bhavs = buildBhavs(lagnaPlanet.rashiNum);

  for (const pKey of ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu']) {
    const p = vData[pKey];
    if (p) placePlanet(bhavs, p.rashiNum, p.name);
  }
  return bhavs;
}

export function calculateChartSvg(input: ChartInput): string {
  const {
    year,
    month,
    day,
    hour = 12,
    minute = 0,
    timezoneOffset = 0,
    latitude = 0,
    longitude = 0,
    style = 'north',
    varga = 'D1',
    method = 'parashari',
  } = input;

  if (!year || !month || !day) throw new Error('Missing date parameters');

  const dateObj = localToUTC(year, month, day, hour, minute, timezoneOffset);
  const ayanamsaSystem = normalizeAyanamsaKey(input.ayanamsa);
  const explicitFrame = input.calculationMode || input.observerType;

  let bhavs: BhavCell[];
  if (varga.toUpperCase() === 'D1') {
    bhavs = buildD1Bhavs(dateObj, latitude, longitude, {
      ayanamsa: ayanamsaSystem,
      ...(explicitFrame ? { observerFrame: normalizeCalculationFrame(explicitFrame) } : {}),
    });
  } else {
    const vargaNum = parseInt(varga.toUpperCase().replace('D', ''), 10);
    if (isNaN(vargaNum)) throw new Error(`Invalid Varga ${varga}`);
    bhavs = buildVargaBhavs(
      dateObj,
      latitude,
      longitude,
      vargaNum,
      method,
      ayanamsaSystem,
      normalizeCalculationFrame(explicitFrame || 'topocentric')
    );
  }

  return style === 'south' ? drawSouthIndianChart(bhavs) : drawNorthIndianChart(bhavs);
}