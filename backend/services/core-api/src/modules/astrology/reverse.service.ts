/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Reverse (Nashta Jataka) Service
 * Ported from astrology-api reference: functions/api/reverse.js
 */

import { findDateFromCriteria, ReverseCriteria, ReverseResult } from './engine/reverse-engine';

export interface ReverseInput {
  targetDegrees?: Record<string, number>;
  targetRashis?: Record<string, number>;
  targetNakshatras?: Record<string, number>;
  targetPadas?: Record<string, number>;
  startYear: number;
  endYear: number;
  latitude?: number;
  longitude?: number;
  margin?: number;
}

export function calculateReverse(input: ReverseInput): ReverseResult {
  const { targetDegrees, targetRashis, targetNakshatras, targetPadas, startYear, endYear, latitude = 0, longitude = 0, margin } = input;

  if ((!targetDegrees && !targetRashis && !targetNakshatras) || !startYear || !endYear) {
    throw new Error(
      'Missing required parameters. Need targetDegrees, targetRashis, OR targetNakshatras, along with startYear, and endYear.'
    );
  }

  const hasLagnaTarget =
    (targetDegrees && targetDegrees.lagna !== undefined) ||
    (targetRashis && targetRashis.lagna !== undefined) ||
    (targetNakshatras && targetNakshatras.lagna !== undefined);

  if (hasLagnaTarget && latitude === 0 && longitude === 0) {
    throw new Error('Lagna calculation requires a valid latitude and longitude in the request body.');
  }

  const customMargin = margin !== undefined ? parseFloat(String(margin)) : null;
  const criteria: ReverseCriteria = { targetDegrees, targetRashis, targetNakshatras, targetPadas };

  return findDateFromCriteria(
    criteria,
    parseInt(String(startYear), 10),
    parseInt(String(endYear), 10),
    parseFloat(String(latitude)),
    parseFloat(String(longitude)),
    customMargin
  );
}