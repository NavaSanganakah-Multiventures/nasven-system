/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Synastry Profile Calculation Engine
 * Ported from astrology-api reference: functions/api/matchmaking/synastry.js
 */

import * as Astronomy from 'astronomy-engine';
import { Body, Observer } from 'astronomy-engine';
import { parseISTtoUTC, getLahiriAyanamsa, normalizeAngle, getTopocentricSiderealLongitude, formatResponseTimestamps } from './astro-engine-core';

export const SYN_PLANETS = ['sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn'];

export const SYN_RASHI_LORDS = [
  'mars', 'venus', 'mercury', 'moon', 'sun', 'mercury', 'venus', 'mars', 'jupiter', 'saturn', 'saturn', 'jupiter',
];

export const SYN_BODY_MAP: Record<string, Body> = {
  sun: Body.Sun,
  moon: Body.Moon,
  mars: Body.Mars,
  mercury: Body.Mercury,
  jupiter: Body.Jupiter,
  venus: Body.Venus,
  saturn: Body.Saturn,
};

export interface SynastryProfileInput {
  dateIST: string;
  lat: number;
  lon: number;
}

export interface SynastryPlanetData {
  longitude: number;
  rashi: number;
  navamshaRashi: number;
  nakshatra: number;
  house: number;
}

export interface SynastryProfile {
  lagna: { longitude: number; rashi: number; navamshaRashi: number };
  saptamesh: { lord: string; planetDetails: SynastryPlanetData };
  planets: Record<string, SynastryPlanetData>;
  moon: SynastryPlanetData;
  venus: SynastryPlanetData;
  observer: { lat: number; lon: number; elevation: number };
  timestamps: { timestampUTC: string; timestampIST: string };
}

function getSiderealAscendant(dateUTC: Date, latitude: number, longitude: number): number {
  const time = new Astronomy.AstroTime(dateUTC);
  let lst = Astronomy.SiderealTime(time) * 15 + longitude;
  if (lst >= 360) lst -= 360;
  if (lst < 0) lst += 360;

  const e = (23.4392911 * Math.PI) / 180;
  const latRad = (latitude * Math.PI) / 180;
  const lstRad = (lst * Math.PI) / 180;

  let ascTropicalDeg =
    (Math.atan2(
      Math.cos(lstRad),
      -Math.sin(lstRad) * Math.cos(e) - Math.tan(latRad) * Math.sin(e)
    ) *
      180) /
    Math.PI;
  if (ascTropicalDeg < 0) ascTropicalDeg += 360;

  return normalizeAngle(ascTropicalDeg - getLahiriAyanamsa(dateUTC));
}

export function getNavamshaSign(longitude: number): number {
  const rashi = Math.floor(longitude / 30);
  const degreeInRashi = longitude % 30;
  const pada = Math.min(8, Math.floor(degreeInRashi / (30 / 9)));

  const offsets = [0, 9, 6, 3];
  return (offsets[rashi % 4] + pada) % 12;
}

export function getRelativeHouse(planetRashi: number, ascendantRashi: number): number {
  let house = planetRashi - ascendantRashi + 1;
  if (house <= 0) house += 12;
  return house;
}

export function calculateProfile(profileData: SynastryProfileInput): SynastryProfile {
  const { dateIST, lat, lon } = profileData;

  const [datePart, timePart] = dateIST.split(', ');
  const [day, month, year] = datePart.split('/').map(Number);
  const [time, modifier] = timePart.split(' ');
  let [hours, minutes, seconds] = time.split(':').map(Number);

  if (modifier.toUpperCase() === 'PM' && hours < 12) hours += 12;
  else if (modifier.toUpperCase() === 'AM' && hours === 12) hours = 0;

  const utcDate = parseISTtoUTC(year, month, day, hours, minutes, seconds);
  const observer = new Observer(lat, lon, 0);

  const lagnaLon = getSiderealAscendant(utcDate, lat, lon);
  const lagnaRashi = Math.floor(lagnaLon / 30);

  const saptameshRashi = (lagnaRashi + 6) % 12;
  const saptameshLord = SYN_RASHI_LORDS[saptameshRashi];

  const planets: Record<string, SynastryPlanetData> = {};
  for (const p of SYN_PLANETS) {
    const lon = getTopocentricSiderealLongitude(SYN_BODY_MAP[p], utcDate, observer);
    planets[p] = {
      longitude: lon,
      rashi: Math.floor(lon / 30),
      navamshaRashi: getNavamshaSign(lon),
      nakshatra: Math.floor(lon / (360 / 27)),
      house: getRelativeHouse(Math.floor(lon / 30), lagnaRashi),
    };
  }

  return {
    lagna: {
      longitude: lagnaLon,
      rashi: lagnaRashi,
      navamshaRashi: getNavamshaSign(lagnaLon),
    },
    saptamesh: { lord: saptameshLord, planetDetails: planets[saptameshLord] },
    planets,
    moon: planets['moon'],
    venus: planets['venus'],
    observer: { lat, lon, elevation: 0 },
    timestamps: formatResponseTimestamps(utcDate),
  };
}