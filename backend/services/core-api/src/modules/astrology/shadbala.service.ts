/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Shadbala Service
 * Ported from astrology-api reference: functions/api/shadbala.js
 */

import { AstroTime, Observer, Equator, Ecliptic, Body } from 'astronomy-engine';
import { localToUTC, getAyanamsaFromTime, normalizeAngle, getLagnaNirayanaFromTime } from './engine/astro-engine-core';

export interface ShadbalaInput {
  year: number;
  month: number;
  day: number;
  hour?: number;
  minute?: number;
  timezoneOffset?: number;
  latitude?: number;
  longitude?: number;
}

export interface ShadbalaBody {
  name: string;
  sthana_bala: number;
  dig_bala: number;
  kala_bala: number;
  cheshta_bala: number;
  naisargika_bala: number;
  drik_bala: number;
  total_virupas: number;
  total_rupas: number;
}

const PLANETS = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'];
const BODY_MAP: Record<string, Body> = {
  Sun: Body.Sun, Moon: Body.Moon, Mars: Body.Mars, Mercury: Body.Mercury,
  Jupiter: Body.Jupiter, Venus: Body.Venus, Saturn: Body.Saturn,
};
const P_NAMES: Record<string, string> = {
  Sun: 'सूर्य', Moon: 'चंद्र', Mars: 'मंगल', Mercury: 'बुध',
  Jupiter: 'गुरु', Venus: 'शुक्र', Saturn: 'शनि',
};
const NAISARGIKA: Record<string, number> = {
  Sun: 60, Moon: 51, Venus: 42, Jupiter: 34, Mercury: 25, Mars: 17, Saturn: 8,
};
const DIG_TARGETS: Record<string, number> = {
  Sun: 10, Mars: 10, Moon: 4, Venus: 4, Jupiter: 1, Mercury: 1, Saturn: 7,
};

export function calculateShadbala(input: ShadbalaInput): Record<string, ShadbalaBody> {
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
  const ayanamsa = getAyanamsaFromTime(time);

  const lagnaRashi = Math.floor(getLagnaNirayanaFromTime(time, obs) / 30) + 1;

  const positions: Record<string, { nirayana: number; rashi: number; name: string }> = {};
  for (const p of PLANETS) {
    const eq = Equator(BODY_MAP[p], time, obs, true, true);
    const ecl = Ecliptic(eq.vec);
    const nirayana = normalizeAngle(ecl.elon - ayanamsa);
    positions[p] = { nirayana, rashi: Math.floor(nirayana / 30) + 1, name: P_NAMES[p] };
  }

  const getDigBala = (p: string, rashi: number): number => {
    const bhav = ((rashi - lagnaRashi + 12) % 12) + 1;
    const diff = Math.abs(bhav - DIG_TARGETS[p]);
    const dist = Math.min(diff, 12 - diff);
    return (6 - dist) * 10;
  };

  const isDayBirth = hour >= 6 && hour <= 18;

  const shadbala: Record<string, ShadbalaBody> = {};

  for (const p of PLANETS) {
    const rashi = positions[p].rashi;

    const sthana = 30;
    const dig = getDigBala(p, rashi);

    let kala = 30;
    if (isDayBirth && ['Sun', 'Jupiter', 'Venus'].includes(p)) kala = 60;
    if (!isDayBirth && ['Moon', 'Mars', 'Saturn'].includes(p)) kala = 60;
    if (p === 'Mercury') kala = 60;

    const cheshta = 30;
    const drik = 30;
    const nais = NAISARGIKA[p];

    const totalVirupas = sthana + dig + kala + cheshta + drik + nais;

    shadbala[p.toLowerCase()] = {
      name: positions[p].name,
      sthana_bala: sthana,
      dig_bala: dig,
      kala_bala: kala,
      cheshta_bala: cheshta,
      naisargika_bala: nais,
      drik_bala: drik,
      total_virupas: totalVirupas,
      total_rupas: parseFloat((totalVirupas / 60).toFixed(2)),
    };
  }

  return shadbala;
}