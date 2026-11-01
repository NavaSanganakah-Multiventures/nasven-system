/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — BNN & Matchmaking Service Wrappers
 */

import {
  getBhriguYogas,
  getBhriguTiming,
} from './engine/bnn-logic';
import { getBhriguCareerAndMarriage, BnnImpactRow } from './engine/bnn-career-marriage';
import { calculateAdvancedAshtakootMilan, AshtakootResult, MatchProfile } from './engine/matchmaking-logic';

export function calculateBnnYogas(input: { dateString: string }): {
  planetaryPositions: Record<string, string>;
  bhriguYogas: Array<{ planetsInvolved: string; relationship: string; yogaName: string; prediction: string }>;
} {
  if (!input.dateString) throw new Error('Missing required parameter: dateString (e.g., YYYY-MM-DD)');
  return getBhriguYogas(input.dateString);
}

export function calculateBnnTiming(input: { dateString: string; targetAge: number }): {
  targetAge: number;
  progressedJupiterSign: string;
  impactingPlanets: Array<{ planet: string; relationship: string; effect: string }>;
  prediction: string;
} {
  if (!input.dateString || input.targetAge === undefined) {
    throw new Error('Missing required parameters: dateString, targetAge');
  }
  return getBhriguTiming(input.dateString, input.targetAge);
}

export function calculateBnnCareerMarriage(input: { dateString: string; gender: 'male' | 'female' }): {
  career: { karaka: string; impactingPlanets: BnnImpactRow[]; prediction: string };
  marriage: { karaka: string; impactingPlanets: BnnImpactRow[]; prediction: string };
} {
  if (!input.dateString || !input.gender || (input.gender !== 'male' && input.gender !== 'female')) {
    throw new Error(`Missing or invalid parameters: dateString, gender ('male' or 'female')`);
  }
  return getBhriguCareerAndMarriage(input.dateString, input.gender);
}

export function calculateAshtakootMilan(input: { boyProfile: MatchProfile; girlProfile: MatchProfile }): AshtakootResult {
  const { boyProfile, girlProfile } = input;
  if (!boyProfile || !girlProfile || !boyProfile.dateIST || !girlProfile.dateIST) {
    throw new Error('Missing required parameters: boyProfile and girlProfile with dateIST.');
  }
  return calculateAdvancedAshtakootMilan(boyProfile, girlProfile);
}