/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Ayanamsha Systems & Observer Coordinate Frames
 * Supports Classical Vedic Ayanamsas and Geocentric vs Topocentric Coordinates
 */

import * as Astronomy from 'astronomy-engine';
import { AYANAMSA_OFFSETS_J2000, AyanamsaSystem, CalculationFrame } from './constants';

export const AYANAMSA_DISPLAY_NAMES: Record<string, string> = {
  LAHIRI: 'Lahiri (Chitrapaksha)',
  RAMAN: 'B.V. Raman',
  KP: 'Krishnamurti Padhdhati (KP)',
  YUKTESHWAR: 'Sri Yukteshwar',
  TRUE_CHITRA: 'True Chitra',
  SURYA_SIDDHANTA: 'Surya Siddhanta',
  SAYANA: 'Sayana (Tropical)',
};

export function normalizeAyanamsaKey(key?: string): AyanamsaSystem {
  if (!key) return 'LAHIRI';
  const clean = key.toUpperCase().trim().replace(/[\s-]/g, '_');
  if (clean in AYANAMSA_OFFSETS_J2000) {
    return clean as AyanamsaSystem;
  }
  if (clean.includes('RAMAN')) return 'RAMAN';
  if (clean.includes('KP') || clean.includes('KRISHNAMURTI')) return 'KP';
  if (clean.includes('YUKTESHWAR')) return 'YUKTESHWAR';
  if (clean.includes('CHITRA')) return 'TRUE_CHITRA';
  if (clean.includes('SURYA') || clean.includes('SIDDHANTA')) return 'SURYA_SIDDHANTA';
  if (clean.includes('SAYANA') || clean.includes('TROPICAL')) return 'SAYANA';
  return 'LAHIRI';
}

export function normalizeCalculationFrame(frame?: string): CalculationFrame {
  if (!frame) return 'geocentric';
  const clean = frame.toLowerCase().trim();
  return clean === 'topocentric' ? 'topocentric' : 'geocentric';
}

/**
 * Calculates numerical ayanamsa in degrees from AstroTime for a given system.
 */
export function getAyanamsaFromTime(
  time: Astronomy.AstroTime,
  system: string = 'LAHIRI'
): number {
  const normKey = normalizeAyanamsaKey(system);
  if (normKey === 'SAYANA') {
    return 0.0;
  }

  const baseJ2000 = AYANAMSA_OFFSETS_J2000[normKey] ?? AYANAMSA_OFFSETS_J2000.LAHIRI;
  const T = time.tt / 36525.0;
  const precession = T * (1.39656 - 0.00009 * T);
  let result = (baseJ2000 + precession) % 360;
  if (result < 0) result += 360;
  return result;
}

/**
 * Returns formatted Ayanamsa info object with display name and numerical value.
 */
export function getAyanamsaInfo(
  time: Astronomy.AstroTime,
  system: string = 'LAHIRI'
): { name: string; value: number; system: string } {
  const normKey = normalizeAyanamsaKey(system);
  const value = getAyanamsaFromTime(time, normKey);
  const name = AYANAMSA_DISPLAY_NAMES[normKey] || AYANAMSA_DISPLAY_NAMES.LAHIRI;
  return {
    name,
    value: Number(value.toFixed(4)),
    system: normKey,
  };
}

/**
 * Ecliptic-of-date coordinates of a body.
 *
 * `Astronomy.Ecliptic()` converts an **EQJ (J2000 mean equator)** vector into
 * the true ecliptic of date. The input must therefore stay in the J2000 frame:
 * passing an equator-of-date vector (`Equator(..., ofdate = true)`) makes the
 * conversion apply precession twice. In 2026 that is ~0.38° — enough to move
 * nakshatra padas, D9 navamsha and tithi/nakshatra end times off their boundary.
 * This helper is the single place that owns that convention.
 */
export function getEclipticOfDate(
  body: Astronomy.Body,
  time: Astronomy.AstroTime,
  observer: Astronomy.Observer,
  frame: CalculationFrame = 'geocentric'
): Astronomy.EclipticCoordinates {
  if (normalizeCalculationFrame(frame) === 'topocentric') {
    // ofdate = false keeps the EQJ frame that Ecliptic() expects.
    return Astronomy.Ecliptic(Astronomy.Equator(body, time, observer, false, true).vec);
  }
  // Geocentric: observed from Earth's center (classical Vedic standard).
  return Astronomy.Ecliptic(Astronomy.GeoVector(body, time, true));
}

/**
 * Computes Ecliptic coordinates of a celestial body in Geocentric (Earth-center)
 * or Topocentric (Observer surface) frame.
 */
export function getBodyEcliptic(
  body: Astronomy.Body,
  time: Astronomy.AstroTime,
  observer: Astronomy.Observer,
  frame: CalculationFrame = 'geocentric'
): { elon: number; elat: number } {
  const ecl = getEclipticOfDate(body, time, observer, frame);
  return { elon: ecl.elon, elat: ecl.elat };
}

