/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Ephemeris Service
 * Ported from astrology-api reference: functions/api/ephemeris.js
 */

import { AstroTime, Observer, Equator, Body } from 'astronomy-engine';
import { localToUTC, getEclipticOfDate } from './engine/astro-engine-core';

export interface EphemerisInput {
  year: number;
  month: number;
  day: number;
  hour?: number;
  minute?: number;
  timezoneOffset?: number;
  latitude?: number;
  longitude?: number;
}

export interface EphemerisBody {
  name: string;
  rightAscension: number;
  declination: number;
  eclipticLongitude: number;
  eclipticLatitude: number;
  distanceAU: number;
  dailySpeedDegrees: number;
  isRetrograde: boolean;
  motionType: string;
}

const PLANETS: Array<{ id: string; name: string; body: Body }> = [
  { id: 'Sun', name: 'सूर्य', body: Body.Sun },
  { id: 'Moon', name: 'चंद्र', body: Body.Moon },
  { id: 'Mars', name: 'मंगल', body: Body.Mars },
  { id: 'Mercury', name: 'बुध', body: Body.Mercury },
  { id: 'Jupiter', name: 'गुरु', body: Body.Jupiter },
  { id: 'Venus', name: 'शुक्र', body: Body.Venus },
  { id: 'Saturn', name: 'शनि', body: Body.Saturn },
  { id: 'Uranus', name: 'अरुण', body: Body.Uranus },
  { id: 'Neptune', name: 'वरुण', body: Body.Neptune },
  { id: 'Pluto', name: 'यम', body: Body.Pluto },
];

export function calculateEphemeris(input: EphemerisInput): Record<string, EphemerisBody> {
  const {
    year,
    month,
    day,
    hour = 12,
    minute = 0,
    timezoneOffset = 0,
    latitude = 0,
    longitude = 0,
  } = input;

  const dateObj = localToUTC(year, month, day, hour, minute, timezoneOffset);
  const time = new AstroTime(dateObj);
  const obs = new Observer(latitude, longitude, 0);

  const timePrev = new AstroTime(new Date(dateObj.getTime() - 24 * 60 * 60 * 1000));

  const ephemeris: Record<string, EphemerisBody> = {};

  for (const p of PLANETS) {
    const eq = Equator(p.body, time, obs, true, true);
    const ecl = getEclipticOfDate(p.body, time, obs, 'topocentric');

    const eclPrev = getEclipticOfDate(p.body, timePrev, obs, 'topocentric');

    let speed = ecl.elon - eclPrev.elon;
    if (speed < -180) speed += 360;
    if (speed > 180) speed -= 360;

    const isRetrograde = speed < 0 && p.id !== 'Sun' && p.id !== 'Moon';
    const distanceAU = Math.sqrt(eq.vec.x * eq.vec.x + eq.vec.y * eq.vec.y + eq.vec.z * eq.vec.z);

    ephemeris[p.id.toLowerCase()] = {
      name: p.name,
      rightAscension: eq.ra,
      declination: eq.dec,
      eclipticLongitude: ecl.elon,
      eclipticLatitude: ecl.elat,
      distanceAU,
      dailySpeedDegrees: speed,
      isRetrograde,
      motionType: isRetrograde ? 'वक्री (Retrograde)' : 'मार्गी (Direct)',
    };
  }

  return ephemeris;
}