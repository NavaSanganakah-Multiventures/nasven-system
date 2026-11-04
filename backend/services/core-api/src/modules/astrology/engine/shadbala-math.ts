/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Authentic Parashari Shadbala Math Engine
 * Brihat Parashara Hora Shastra (BPHS) 6-Fold Planetary Strength Formulas.
 * Rule 12 compliant: Sub-250 lines modular mathematical core.
 */

export interface PlanetPos {
  id: string;
  name: string;
  nirayana: number;
  rashi: number;
  speed?: number;
  isRetrograde?: boolean;
}

export interface ShadbalaBreakdown {
  sthana_bala: {
    uchcha: number;
    saptavargaja: number;
    ojhayugma: number;
    kendradi: number;
    drekkana: number;
    total: number;
  };
  dig_bala: number;
  kala_bala: {
    nathonnatha: number;
    paksha: number;
    tribhaga: number;
    varsha_masa_dina_hora: number;
    ayana: number;
    total: number;
  };
  cheshta_bala: number;
  naisargika_bala: number;
  drik_bala: number;
  total_virupas: number;
  total_rupas: number;
  required_rupas: number;
  is_strong: boolean;
  ishta_phala: number;
  kashta_phala: number;
}

// Deep debilitation (Neecha) Nirayana degrees
export const NEECHA_DEGREES: Record<string, number> = {
  Sun: 190,     // Libra 10°
  Moon: 213,    // Scorpio 3°
  Mars: 118,    // Cancer 28°
  Mercury: 345, // Pisces 15°
  Jupiter: 275, // Capricorn 5°
  Venus: 177,   // Virgo 27°
  Saturn: 20,   // Aries 20°
};

// Natural (Naisargika) strength in virupas (BPHS)
export const NAISARGIKA_VIRUPAS: Record<string, number> = {
  Sun: 60.0,
  Moon: 51.43,
  Venus: 42.86,
  Jupiter: 34.29,
  Mercury: 25.71,
  Mars: 17.14,
  Saturn: 8.57,
};

// Directional (Digbala) powerful house cusps (1-based: 1=Asc, 4=IC, 7=Desc, 10=MC)
export const DIGBALA_POWER_HOUSES: Record<string, number> = {
  Sun: 10, Mars: 10, Moon: 4, Venus: 4, Jupiter: 1, Mercury: 1, Saturn: 7,
};

// Minimum required Rupas for strength per BPHS
export const MIN_REQUIRED_RUPAS: Record<string, number> = {
  Sun: 6.5, Moon: 6.0, Mars: 5.0, Mercury: 7.0, Jupiter: 6.5, Venus: 5.5, Saturn: 5.0,
};

export function calcUchchaBala(planet: string, nirayana: number): number {
  const neecha = NEECHA_DEGREES[planet] ?? 0;
  let diff = Math.abs(nirayana - neecha);
  if (diff > 180) diff = 360 - diff;
  return parseFloat((diff / 3.0).toFixed(2)); // 0 to 60 virupas
}

export function calcDigBala(planet: string, planetRashi: number, lagnaRashi: number): number {
  const targetHouse = DIGBALA_POWER_HOUSES[planet] ?? 1;
  const currentHouse = ((planetRashi - lagnaRashi + 12) % 12) + 1;
  // Powerless house is 6 houses away
  const powerlessHouse = ((targetHouse + 6 - 1) % 12) + 1;
  let diff = Math.abs(currentHouse - powerlessHouse);
  if (diff > 6) diff = 12 - diff;
  return parseFloat(((diff / 6.0) * 60.0).toFixed(2)); // 0 to 60 virupas
}

export function calcKendradiBala(planetRashi: number, lagnaRashi: number): number {
  const house = ((planetRashi - lagnaRashi + 12) % 12) + 1;
  if ([1, 4, 7, 10].includes(house)) return 60; // Kendra
  if ([2, 5, 8, 11].includes(house)) return 30; // Panaphara
  return 15; // Apoklima (3, 6, 9, 12)
}

export function calcOjhaYugmaBala(planet: string, rashi: number, navamshaRashi: number): number {
  const isOddRashi = rashi % 2 !== 0;
  const isOddNav = navamshaRashi % 2 !== 0;
  const male = ['Sun', 'Mars', 'Jupiter', 'Mercury'].includes(planet);
  let score = 0;
  if (male) {
    if (isOddRashi) score += 15;
    if (isOddNav) score += 15;
  } else {
    if (!isOddRashi) score += 15;
    if (!isOddNav) score += 15;
  }
  return score;
}

export function calcDrekkanaBala(planet: string, degreeInSign: number): number {
  const drekkana = Math.floor(degreeInSign / 10); // 0, 1, 2
  if (['Sun', 'Mars', 'Jupiter'].includes(planet) && drekkana === 0) return 15;
  if (['Mercury', 'Saturn'].includes(planet) && drekkana === 1) return 15;
  if (['Moon', 'Venus'].includes(planet) && drekkana === 2) return 15;
  return 0;
}

export function calcKalaBala(
  planet: string,
  hour: number,
  sunNirayana: number,
  moonNirayana: number,
  weekday: number
): { nathonnatha: number; paksha: number; tribhaga: number; vmdh: number; ayana: number; total: number } {
  const isDay = hour >= 6 && hour < 18;
  let nathonnatha = 0;
  if (isDay) {
    if (['Sun', 'Jupiter', 'Venus'].includes(planet)) nathonnatha = 60;
    else if (planet === 'Mercury') nathonnatha = 60;
  } else {
    if (['Moon', 'Mars', 'Saturn'].includes(planet)) nathonnatha = 60;
    else if (planet === 'Mercury') nathonnatha = 60;
  }

  // Paksha Bala (Moon-Sun phase angle)
  let moonSunDiff = moonNirayana - sunNirayana;
  if (moonSunDiff < 0) moonSunDiff += 360;
  const isBenefic = ['Jupiter', 'Venus'].includes(planet) ||
    (planet === 'Moon' && moonSunDiff <= 180) ||
    (planet === 'Mercury');
  let paksha = (moonSunDiff <= 180 ? moonSunDiff : 360 - moonSunDiff) / 3.0;
  if (!isBenefic) paksha = 60 - paksha;
  paksha = parseFloat(paksha.toFixed(2));

  // Tribhaga Bala
  let tribhaga = 0;
  if (planet === 'Jupiter') tribhaga = 60;
  else if (isDay) {
    const part = Math.floor(((hour - 6) % 12) / 4);
    if (part === 0 && planet === 'Mercury') tribhaga = 60;
    else if (part === 1 && planet === 'Sun') tribhaga = 60;
    else if (part === 2 && planet === 'Saturn') tribhaga = 60;
  } else {
    const nightHour = hour >= 18 ? hour - 18 : hour + 6;
    const part = Math.floor(nightHour / 4);
    if (part === 0 && planet === 'Moon') tribhaga = 60;
    else if (part === 1 && planet === 'Venus') tribhaga = 60;
    else if (part === 2 && planet === 'Mars') tribhaga = 60;
  }

  // Dina & Hora lord bonus
  const weekdayLords = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'];
  const vmdh = weekdayLords[weekday % 7] === planet ? 45 : 15;
  const ayana = 30; // Seasonal equinoctial standard baseline
  const total = nathonnatha + paksha + tribhaga + vmdh + ayana;

  return { nathonnatha, paksha, tribhaga, vmdh, ayana, total };
}

export function calcCheshtaBala(planet: string, isRetrograde: boolean, speed = 1.0): number {
  if (['Sun', 'Moon'].includes(planet)) return 30; // Sun and Moon do not retrograde; Ayana/Paksha acts
  if (isRetrograde) return 60; // Vakra (Full Cheshta Bala)
  if (speed < 0.5) return 45;  // Anuvakra / Manda
  if (speed > 1.2) return 30;  // Atichara / Sheeghra
  return 15; // Sama
}

export function calcIshtaKashta(uchcha: number, cheshta: number): { ishta: number; kashta: number } {
  const ishta = parseFloat(Math.sqrt(Math.max(0, uchcha * cheshta)).toFixed(2));
  const kashta = parseFloat(Math.sqrt(Math.max(0, (60 - uchcha) * (60 - cheshta))).toFixed(2));
  return { ishta, kashta };
}
