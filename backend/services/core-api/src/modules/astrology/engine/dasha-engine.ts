/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Dasha Period Tree Engine
 * Generic N-level dasha tree generator shared by Vimshottari, Ashtottari and
 * Yogini systems. Ported from astrology-api reference dasha endpoints.
 */

import { DAYS_PER_TROPICAL_YEAR, MS_PER_DAY, DEG_PER_NAKSHATRA } from './constants';

export interface DashaNode {
  lord: string;
  start: string;
  end: string;
  isActive: boolean;
  sub?: DashaNode[];
  [meta: string]: unknown;
}

export interface DashaSystemConfig {
  lords: string[];
  years: number[];
  totalYears: number;
  /** Number of nakshatra divisions (27 or 28 for Ashtottari). */
  nakshatraCount: number;
  /** 0-based nakshatra index → lord index override map (Ashtottari). */
  lordMap?: number[];
  /** Shift applied to nakshatraIndex before lookup (Ashtottari alignment). */
  lordMapOffset?: number;
  /** Custom starting lord index formula (Yogini). */
  startingIndexOverride?: (nakshatraIndex: number) => number;
  /** Optional per-node metadata (Yogini name). */
  nodeMeta?: (lordIndex: number) => Record<string, unknown>;
  /** Hide non-active mahadashas (Vimshottari currentMahadashaOnly). */
  currentMahadashaOnly?: boolean;
}

export interface DashaTreeInput {
  system: DashaSystemConfig;
  moonNirayana: number;
  birthMs: number;
  activeTargetMs: number;
  maxLevel: number;
}

export interface DashaTreeResult {
  startingNakshatra: number;
  dashas: DashaNode[];
}

export function getMoonNakshatraIndex(moonNirayana: number, nakshatraCount: number): number {
  return Math.floor(moonNirayana / (360 / nakshatraCount));
}

export function generateDashaTree(input: DashaTreeInput): DashaTreeResult {
  const { system, moonNirayana, birthMs, activeTargetMs, maxLevel } = input;
  const {
    lords, years, totalYears, nakshatraCount,
  } = system;

  const nakshatraExact = moonNirayana / (360 / nakshatraCount);
  const nakshatraIndex = Math.floor(nakshatraExact);
  const passedFraction = nakshatraExact - nakshatraIndex;

  let startingLordIndex = nakshatraIndex % lords.length;
  if (system.startingIndexOverride) {
    startingLordIndex = system.startingIndexOverride(nakshatraIndex);
  } else if (system.lordMap && system.lordMap.length > 0) {
    const offset = system.lordMapOffset ?? 0;
    const mappedIndex = (nakshatraIndex + nakshatraCount - offset) % nakshatraCount;
    startingLordIndex = system.lordMap[mappedIndex];
  }

  const passedYears = years[startingLordIndex] * passedFraction;
  const fullStartMs = birthMs - passedYears * DAYS_PER_TROPICAL_YEAR * MS_PER_DAY;

  function generateSubDashas(
    startMs: number,
    totalDays: number,
    currentLordIndex: number,
    currentLevel: number
  ): DashaNode[] | undefined {
    if (currentLevel > maxLevel) return undefined;

    const subs: DashaNode[] = [];
    let currentMs = startMs;

    for (let i = 0; i < lords.length; i++) {
      const subLordIndex = (currentLordIndex + i) % lords.length;
      const fraction = years[subLordIndex] / totalYears;
      const subDays = totalDays * fraction;
      const endMs = currentMs + subDays * MS_PER_DAY;

      const expand = activeTargetMs >= currentMs && activeTargetMs < endMs;

      const node: DashaNode = {
        lord: lords[subLordIndex],
        start: new Date(currentMs).toISOString(),
        end: new Date(endMs).toISOString(),
        isActive: expand,
      };
      if (system.nodeMeta) {
        Object.assign(node, system.nodeMeta(subLordIndex));
      }

      if (expand && currentLevel < maxLevel) {
        const childSubs = generateSubDashas(currentMs, subDays, subLordIndex, currentLevel + 1);
        if (childSubs) node.sub = childSubs;
      }

      subs.push(node);
      currentMs = endMs;
    }
    return subs;
  }

  const dashaTree: DashaNode[] = [];
  let currentMahadashaMs = fullStartMs;

  for (let i = 0; i < lords.length; i++) {
    const lordIndex = (startingLordIndex + i) % lords.length;
    const mahadashaDays = years[lordIndex] * DAYS_PER_TROPICAL_YEAR;
    const endMs = currentMahadashaMs + mahadashaDays * MS_PER_DAY;

    const expand = activeTargetMs >= currentMahadashaMs && activeTargetMs < endMs;

    const node: DashaNode = {
      lord: lords[lordIndex],
      start: new Date(currentMahadashaMs).toISOString(),
      end: new Date(endMs).toISOString(),
      isActive: expand,
    };
    if (system.nodeMeta) {
      Object.assign(node, system.nodeMeta(lordIndex));
    }

    if (expand) {
      const childSubs = generateSubDashas(currentMahadashaMs, mahadashaDays, lordIndex, 2);
      if (childSubs) node.sub = childSubs;
    }

    if (!system.currentMahadashaOnly || expand) {
      dashaTree.push(node);
    }
    currentMahadashaMs = endMs;
  }

  return { startingNakshatra: nakshatraIndex + 1, dashas: dashaTree };
}

// ---------------------------------------------------------------------------
// System presets
// ---------------------------------------------------------------------------

export const VIMSHOTTARI: DashaSystemConfig = {
  lords: ['केतु', 'शुक्र', 'सूर्य', 'चंद्र', 'मंगल', 'राहु', 'गुरु', 'शनि', 'बुध'],
  years: [7, 20, 6, 10, 7, 18, 16, 19, 17],
  totalYears: 120,
  nakshatraCount: 27,
};

export const ASHTOTTARI: DashaSystemConfig = {
  lords: ['सूर्य', 'चंद्र', 'मंगल', 'बुध', 'शनि', 'गुरु', 'राहु', 'शुक्र'],
  years: [6, 15, 8, 17, 10, 19, 12, 21],
  totalYears: 108,
  nakshatraCount: 28,
  lordMap: [
    0, 0, 0, 0, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3,
    4, 4, 4, 4, 5, 5, 5, 6, 6, 6, 6, 7, 7, 7,
  ],
  lordMapOffset: 5, // Align Ardra (index 5) to lord 0
};

export const YOGINI: DashaSystemConfig = {
  lords: ['चंद्र', 'सूर्य', 'गुरु', 'मंगल', 'बुध', 'शनि', 'शुक्र', 'राहु'],
  years: [1, 2, 3, 4, 5, 6, 7, 8],
  totalYears: 36,
  nakshatraCount: 27,
  startingIndexOverride: (nakshatraIndex: number) => {
    const nakshatraNum = nakshatraIndex + 1;
    const raw = (nakshatraNum + 3) % 8;
    return raw === 0 ? 7 : raw - 1;
  },
  nodeMeta: (lordIndex: number) => ({
    yogini: ['मंगला', 'पिंगला', 'धान्या', 'भ्रामरी', 'भद्रिका', 'उल्का', 'सिद्धा', 'संकटा'][lordIndex],
  }),
};

export { DEG_PER_NAKSHATRA };