/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Classical Yogas & Doshas Service
 * Detects Parashari Yogas, Manglik, Kaal Sarp, Kemdruma, Pitra & Chandal Doshas.
 * Rule 12 compliant: Sub-250 lines modular service.
 */

import { getPlanetaryPositions } from './engine/astro-logic';
import { localToUTC } from './engine/astro-engine-core';
import { detectParashariYogas, YogaDescription, PlanetaryPositionsMap } from './engine/yogas-logic';
import {
  analyzeManglikDosha,
  analyzeKaalSarpDosha,
  analyzeGeneralDoshas,
  ManglikAnalysis,
  KaalSarpAnalysis,
  GeneralDoshasAnalysis,
} from './engine/doshas-logic';

export interface YogasDoshasInput {
  year: number;
  month: number;
  day: number;
  hour?: number;
  minute?: number;
  timezoneOffset?: number;
  latitude?: number;
  longitude?: number;
}

export interface YogasResponse {
  totalYogasFound: number;
  yogas: YogaDescription[];
}

export interface DoshasResponse {
  manglik: ManglikAnalysis;
  kaalSarp: KaalSarpAnalysis;
  generalDoshas: GeneralDoshasAnalysis;
}

export interface ComprehensiveKundliAnalysis {
  lagnaRashi: number;
  yogas: YogasResponse;
  doshas: DoshasResponse;
}

function getPositions(input: YogasDoshasInput) {
  const {
    year, month, day,
    hour = 12, minute = 0, timezoneOffset = 0,
    latitude = 0, longitude = 0,
  } = input;
  const dateObj = localToUTC(year, month, day, hour, minute, timezoneOffset);
  const positions = getPlanetaryPositions(dateObj, latitude, longitude);
  const lagnaRashi = positions['lagna']?.rashi ?? 1;

  const map: PlanetaryPositionsMap = {};
  for (const [k, v] of Object.entries(positions)) {
    // Only process real lowercase planet entries; avoid zeroed capitalized aliases
    if (k === k.toLowerCase() && v && v.nirayana !== undefined) {
      map[k] = {
        rashi: v.rashi,
        nirayana: v.nirayana,
        name: v.name,
      };
    }
  }

  return { map, lagnaRashi };
}

export function calculateYogasService(input: YogasDoshasInput): YogasResponse {
  const { map, lagnaRashi } = getPositions(input);
  const yogas = detectParashariYogas(map, lagnaRashi);
  return { totalYogasFound: yogas.length, yogas };
}

export function calculateDoshasService(input: YogasDoshasInput): DoshasResponse {
  const { map, lagnaRashi } = getPositions(input);
  const manglik = analyzeManglikDosha(map, lagnaRashi);
  const kaalSarp = analyzeKaalSarpDosha(map, lagnaRashi);
  const generalDoshas = analyzeGeneralDoshas(map, lagnaRashi);
  return { manglik, kaalSarp, generalDoshas };
}

export function calculateComprehensiveAnalysisService(input: YogasDoshasInput): ComprehensiveKundliAnalysis {
  const { map, lagnaRashi } = getPositions(input);
  const yogas = detectParashariYogas(map, lagnaRashi);
  const manglik = analyzeManglikDosha(map, lagnaRashi);
  const kaalSarp = analyzeKaalSarpDosha(map, lagnaRashi);
  const generalDoshas = analyzeGeneralDoshas(map, lagnaRashi);

  return {
    lagnaRashi,
    yogas: { totalYogasFound: yogas.length, yogas },
    doshas: { manglik, kaalSarp, generalDoshas },
  };
}
