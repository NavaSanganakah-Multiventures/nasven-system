/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Gati Engine (horizontal + vertical velocity)
 *
 * Single source of truth for planetary motion. Earlier the same backward
 * 24-hour longitude difference was written twice (ephemeris.service.ts and
 * engine/mandochch-logic.ts); that duplicated formula is replaced here.
 *
 * Horizontal (भुक्ति / गति): rate of change of ecliptic longitude.
 * Vertical has TWO different meanings and they are kept separate:
 *   विक्षेप (शर)  = ecliptic latitude  → विक्षेप-गति
 *   क्रांति        = declination        → क्रांति-गति
 *
 * Method: central difference at ±VELOCITY_STEP_DAYS. A backward 24-hour
 * difference returns yesterday's average, which flips मार्गी/वक्री wrongly
 * around station days; the central difference gives the instantaneous rate.
 */

import { AstroTime, Body, Ecliptic, Equator, Observer } from 'astronomy-engine';
import { PLANET_MEAN_SPEED_DEG_PER_DAY } from './constants';
import { getRahuSayana } from './astro-engine-core';

/** Half-width of the central-difference window, in days (instantaneous rate). */
export const VELOCITY_STEP_DAYS = 0.25;

/** Below this fraction of mean speed a planet is treated as stationary. */
const STATION_RATIO = 0.02;

export type Gati = 'मार्गी' | 'वक्री' | 'स्थिर';
export type GatiLabel = 'मंद' | 'सम' | 'शीघ्र' | 'अतिचारी' | 'स्थिर';
export type Disha = 'उत्तर' | 'दक्षिण' | 'स्थिर';

export interface BodyMotion {
  /** भुक्ति — classical daily motion: longitude travelled in the next 24 hours. */
  bhukti: number;
  /** Instantaneous longitude rate (central difference); negative = वक्री. */
  gati_rate: number;
  /** विक्षेप-गति — ecliptic latitude rate, degrees per day. */
  vikshepa_gati: number;
  /** क्रांति-गति — declination rate, degrees per day. */
  kranti_gati: number;
  /** Right-ascension rate, degrees per day. */
  rekha_gati: number;
  gati: Gati;
  gati_label: GatiLabel;
  /** |gati_rate| ÷ mean speed of that planet. */
  speed_ratio: number;
  vikshepa_disha: Disha;
  kranti_disha: Disha;
  station: boolean;
}

export interface VelocityBasis {
  frame: 'geocentric';
  method: 'central-difference';
  step_days: number;
  longitude_frame: 'sayana-ecliptic';
  ayanamsa_note: string;
  note: string;
}

export const VELOCITY_BASIS: VelocityBasis = {
  frame: 'geocentric',
  method: 'central-difference',
  step_days: VELOCITY_STEP_DAYS,
  longitude_frame: 'sayana-ecliptic',
  ayanamsa_note:
    'गति सायन (sayana) रेखांश पर गिनी जाती है; निरयण अंश दिखाने पर अयनांश-दर (~0.00004°/दिन) घटाकर पढ़ें — अंतर व्यवहार में नगण्य है।',
  note:
    'भुक्ति = अगले 24 घंटे में तय रेखांश (पंचांग की दैनिक गति); गति-दर = तात्क्षणिक (केंद्रीय अंतर)। स्थिर = औसत गति के 2% से कम।',
};

export const MOTION_BODIES: ReadonlyArray<{ id: string; name: string; body: Body }> = [
  { id: 'sun', name: 'सूर्य', body: Body.Sun },
  { id: 'moon', name: 'चंद्र', body: Body.Moon },
  { id: 'mars', name: 'मंगल', body: Body.Mars },
  { id: 'mercury', name: 'बुध', body: Body.Mercury },
  { id: 'jupiter', name: 'गुरु', body: Body.Jupiter },
  { id: 'venus', name: 'शुक्र', body: Body.Venus },
  { id: 'saturn', name: 'शनि', body: Body.Saturn },
  { id: 'uranus', name: 'अरुण', body: Body.Uranus },
  { id: 'neptune', name: 'वरुण', body: Body.Neptune },
  { id: 'pluto', name: 'यम', body: Body.Pluto },
];

/** Wrap an angular difference into (-180, 180]. */
export function normalizeDelta(deg: number): number {
  let d = deg;
  while (d <= -180) d += 360;
  while (d > 180) d -= 360;
  return d;
}

interface Snapshot {
  lon: number;
  lat: number;
  dec: number;
  ra: number;
}

function snapshot(body: Body, time: AstroTime, observer: Observer): Snapshot {
  const eq = Equator(body, time, observer, true, true);
  const ecl = Ecliptic(eq.vec);
  return { lon: ecl.elon, lat: ecl.elat, dec: eq.dec, ra: eq.ra };
}

function direction(rate: number): Disha {
  if (Math.abs(rate) < 0.001) return 'स्थिर';
  return rate > 0 ? 'उत्तर' : 'दक्षिण';
}

function classify(rate: number, ratio: number, isLuminary: boolean): { gati: Gati; label: GatiLabel; station: boolean } {
  const station = !isLuminary && ratio < STATION_RATIO;
  if (station) return { gati: 'स्थिर', label: 'स्थिर', station };
  if (rate < 0 && !isLuminary) {
    const label: GatiLabel = ratio > 1.1 ? 'शीघ्र' : ratio < 0.9 ? 'मंद' : 'सम';
    return { gati: 'वक्री', label, station };
  }
  const label: GatiLabel = ratio > 1.5 ? 'अतिचारी' : ratio > 1.1 ? 'शीघ्र' : ratio < 0.9 ? 'मंद' : 'सम';
  return { gati: 'मार्गी', label, station };
}

/** Instantaneous motion of one body at `time`. */
export function calculateBodyMotion(
  body: Body,
  id: string,
  time: AstroTime,
  observer: Observer,
  stepDays: number = VELOCITY_STEP_DAYS
): BodyMotion {
  const span = 2 * stepDays;
  const before = snapshot(body, time.AddDays(-stepDays), observer);
  const now = snapshot(body, time, observer);
  const after = snapshot(body, time.AddDays(stepDays), observer);
  const tomorrow = snapshot(body, time.AddDays(1), observer);

  const rate = normalizeDelta(after.lon - before.lon) / span;
  const bhukti = normalizeDelta(tomorrow.lon - now.lon);
  const vikshepaGati = (after.lat - before.lat) / span;
  const krantiGati = (after.dec - before.dec) / span;
  const rekhaGati = normalizeDelta(after.ra - before.ra) / span;

  const mean = PLANET_MEAN_SPEED_DEG_PER_DAY[id] ?? 1;
  const ratio = Math.abs(rate) / mean;
  const isLuminary = id === 'sun' || id === 'moon';
  const { gati, label, station } = classify(rate, ratio, isLuminary);

  return {
    bhukti: round5(bhukti),
    gati_rate: round5(rate),
    vikshepa_gati: round5(vikshepaGati),
    kranti_gati: round5(krantiGati),
    rekha_gati: round5(rekhaGati),
    gati,
    gati_label: label,
    speed_ratio: round5(ratio),
    vikshepa_disha: direction(vikshepaGati),
    kranti_disha: direction(krantiGati),
    station,
  };
}

function round5(n: number): number {
  return Math.round(n * 100000) / 100000;
}

function nodeLongitude(time: AstroTime): number {
  return getRahuSayana(time.tt / 36525);
}

/**
 * Mean node (राहु) motion. In the mean-node model the node lies on the
 * ecliptic, so विक्षेप and क्रांति rates are zero by definition. केतु is
 * always 180° away, so it carries exactly the same rate.
 */
export function calculateNodeMotion(time: AstroTime, stepDays: number = VELOCITY_STEP_DAYS): BodyMotion {
  const span = 2 * stepDays;
  const rate = normalizeDelta(nodeLongitude(time.AddDays(stepDays)) - nodeLongitude(time.AddDays(-stepDays))) / span;
  const bhukti = normalizeDelta(nodeLongitude(time.AddDays(1)) - nodeLongitude(time));
  const mean = PLANET_MEAN_SPEED_DEG_PER_DAY.rahu ?? 0.0529;
  const ratio = Math.abs(rate) / mean;
  return {
    bhukti: round5(bhukti),
    gati_rate: round5(rate),
    vikshepa_gati: 0,
    kranti_gati: 0,
    rekha_gati: 0,
    gati: 'वक्री',
    gati_label: ratio > 1.1 ? 'शीघ्र' : ratio < 0.9 ? 'मंद' : 'सम',
    speed_ratio: round5(ratio),
    vikshepa_disha: 'स्थिर',
    kranti_disha: 'स्थिर',
    station: false,
  };
}

/** Motion of every tracked body at one instant. */
export function calculateAllMotions(
  time: AstroTime,
  observer: Observer,
  stepDays: number = VELOCITY_STEP_DAYS
): Record<string, BodyMotion> {
  const out: Record<string, BodyMotion> = {};
  for (const p of MOTION_BODIES) {
    out[p.id] = calculateBodyMotion(p.body, p.id, time, observer, stepDays);
  }
  return out;
}
