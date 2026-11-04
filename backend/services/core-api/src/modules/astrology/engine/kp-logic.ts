/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Krishnamurti Paddhati (KP) Astrology Engine
 * Placidus Sub-Lords, 4-Fold House Significators, Ruling Planets (RP) & 1-249 Table.
 * Rule 12 compliant: Sub-250 lines modular core.
 */

export interface KpPosition {
  nirayana: number;
  signLord: string;
  starLord: string;
  subLord: string;
  subSubLord: string;
}

const KP_LORDS = ['Ketu', 'Venus', 'Sun', 'Moon', 'Mars', 'Rahu', 'Jupiter', 'Saturn', 'Mercury'];
const KP_YEARS = [7, 20, 6, 10, 7, 18, 16, 19, 17];
const TOTAL_YEARS = 120;
const DEG_PER_NAKSHATRA = 360 / 27; // 13.3333°

const SIGN_LORDS = [
  'Mars', 'Venus', 'Mercury', 'Moon', 'Sun', 'Mercury',
  'Venus', 'Mars', 'Jupiter', 'Saturn', 'Saturn', 'Jupiter',
];

export function getKpSignLord(nirayana: number): string {
  const signIndex = Math.floor(nirayana / 30) % 12;
  return SIGN_LORDS[signIndex];
}

export function getKpStarLord(nirayana: number): string {
  const nakIndex = Math.floor(nirayana / DEG_PER_NAKSHATRA) % 27;
  return KP_LORDS[nakIndex % 9];
}

export function getKpSubLord(nirayana: number): { subLord: string; subSubLord: string } {
  const nakIndex = Math.floor(nirayana / DEG_PER_NAKSHATRA) % 27;
  const startLordIndex = nakIndex % 9;
  const degInNak = nirayana % DEG_PER_NAKSHATRA;

  let accumulated = 0;
  let subLord = KP_LORDS[startLordIndex];
  let subLordIdx = startLordIndex;
  let degInSub = 0;
  let subArc = 0;

  for (let i = 0; i < 9; i++) {
    const idx = (startLordIndex + i) % 9;
    const span = (KP_YEARS[idx] / TOTAL_YEARS) * DEG_PER_NAKSHATRA;
    if (degInNak >= accumulated && degInNak < accumulated + span) {
      subLord = KP_LORDS[idx];
      subLordIdx = idx;
      degInSub = degInNak - accumulated;
      subArc = span;
      break;
    }
    accumulated += span;
  }

  // Sub-Sub Lord
  let subSubLord = KP_LORDS[subLordIdx];
  let subAcc = 0;
  for (let j = 0; j < 9; j++) {
    const sidx = (subLordIdx + j) % 9;
    const sspan = (KP_YEARS[sidx] / TOTAL_YEARS) * subArc;
    if (degInSub >= subAcc && degInSub < subAcc + sspan) {
      subSubLord = KP_LORDS[sidx];
      break;
    }
    subAcc += sspan;
  }

  return { subLord, subSubLord };
}

export function getKpDetails(nirayana: number): KpPosition {
  const signLord = getKpSignLord(nirayana);
  const starLord = getKpStarLord(nirayana);
  const { subLord, subSubLord } = getKpSubLord(nirayana);
  return { nirayana, signLord, starLord, subLord, subSubLord };
}

export interface KpRulingPlanets {
  ascendantSignLord: string;
  ascendantStarLord: string;
  moonSignLord: string;
  moonStarLord: string;
  dayLord: string;
  primaryRulingPlanets: string[];
}

export function calculateRulingPlanets(
  lagnaNirayana: number,
  moonNirayana: number,
  weekday: number
): KpRulingPlanets {
  const ascSignLord = getKpSignLord(lagnaNirayana);
  const ascStarLord = getKpStarLord(lagnaNirayana);
  const moonSignLord = getKpSignLord(moonNirayana);
  const moonStarLord = getKpStarLord(moonNirayana);
  const dayLords = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'];
  const dayLord = dayLords[weekday % 7];

  const set = new Set([ascStarLord, ascSignLord, moonStarLord, moonSignLord, dayLord]);
  return {
    ascendantSignLord: ascSignLord,
    ascendantStarLord: ascStarLord,
    moonSignLord,
    moonStarLord,
    dayLord,
    primaryRulingPlanets: Array.from(set),
  };
}

export interface KpSignificator {
  house: number;
  levelA: string[]; // Planets in star of occupants
  levelB: string[]; // Occupants
  levelC: string[]; // Planets in star of house lord
  levelD: string[]; // House Lord
}

export function calculateKpSignificators(
  houses: Array<{ house: number; cusp: number }>,
  planets: Record<string, { nirayana: number; starLord: string }>
): KpSignificator[] {
  const result: KpSignificator[] = [];

  for (let h = 1; h <= 12; h++) {
    const nextH = h === 12 ? 1 : h + 1;
    const startCusp = houses[h - 1].cusp;
    const endCusp = houses[nextH - 1].cusp;
    const houseLord = getKpSignLord(startCusp);

    // Level B: Occupants of this house
    const occupants: string[] = [];
    for (const [p, val] of Object.entries(planets)) {
      let deg = val.nirayana;
      let inHouse = false;
      if (startCusp <= endCusp) {
        inHouse = deg >= startCusp && deg < endCusp;
      } else {
        inHouse = deg >= startCusp || deg < endCusp;
      }
      if (inHouse) occupants.push(p);
    }

    // Level A: Planets in star of occupants
    const levelA: string[] = [];
    for (const [p, val] of Object.entries(planets)) {
      if (occupants.includes(val.starLord.toLowerCase())) {
        levelA.push(p);
      }
    }

    // Level C: Planets in star of house lord
    const levelC: string[] = [];
    for (const [p, val] of Object.entries(planets)) {
      if (val.starLord.toLowerCase() === houseLord.toLowerCase()) {
        levelC.push(p);
      }
    }

    result.push({
      house: h,
      levelA,
      levelB: occupants,
      levelC,
      levelD: [houseLord],
    });
  }

  return result;
}
