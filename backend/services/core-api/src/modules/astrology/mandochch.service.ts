/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Mandochch / Mandneech Service
 * Ported from astrology-api reference: functions/api/mandochch.js
 */

import { getPlanetary3DStates, PlanetaryState } from './engine/mandochch-logic';

export interface MandochchInput {
  dateString: string;
}

export function calculateMandochch(input: MandochchInput): Record<string, PlanetaryState> {
  if (!input.dateString) {
    throw new Error('Missing required parameter: dateString (e.g., YYYY-MM-DD)');
  }
  return getPlanetary3DStates(input.dateString);
}