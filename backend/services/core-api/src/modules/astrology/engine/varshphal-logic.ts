/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Tajika Varshphal & Horary (Prashna) Engine
 * Muntha, Varsheshwara, Tajika Yogas (Ithasala, Esharpha, Nakta) & Sahams.
 * Rule 12 compliant: Sub-250 lines modular core.
 */

import { RASHI_NAMES_HINDI } from './constants';

export interface MunthaDetails {
  completedYears: number;
  munthaRashi: number;
  munthaRashiName: string;
  munthaHouse: number;
  isFavorable: boolean;
  prediction: string;
}

export interface TajikaYoga {
  name: string;
  type: 'Ithasala' | 'Esharpha' | 'Nakta' | 'Yamaya' | 'Kamboola';
  fastPlanet: string;
  slowPlanet: string;
  aspectType: 'Conjunction' | 'Trine' | 'Sextile' | 'Square' | 'Opposition';
  isFavorable: boolean;
  meaning: string;
}

export interface SahamItem {
  name: string;
  nameHindi: string;
  nirayana: number;
  rashi: number;
  rashiName: string;
  house: number;
  significance: string;
}

const RASHI_LORDS = [
  'Mars', 'Venus', 'Mercury', 'Moon', 'Sun', 'Mercury',
  'Venus', 'Mars', 'Jupiter', 'Saturn', 'Saturn', 'Jupiter',
];

export function calculateMuntha(
  birthLagnaRashi: number,
  varshLagnaRashi: number,
  birthYear: number,
  targetYear: number
): MunthaDetails {
  const completedYears = Math.max(0, targetYear - birthYear);
  const munthaRashi = ((birthLagnaRashi - 1 + completedYears) % 12) + 1;
  const munthaHouse = ((munthaRashi - varshLagnaRashi + 12) % 12) + 1;

  const favorableHouses = [1, 2, 3, 5, 9, 10, 11];
  const isFavorable = favorableHouses.includes(munthaHouse);

  let prediction = '';
  if (isFavorable) {
    prediction = `मुन्था ${munthaHouse}वें शुभ भाव में स्थित होने से वर्ष में आर्थिक लाभ, पदोन्नति, स्वास्थ्य सुधार एवं सर्वकार्य सिद्धि के प्रबल योग हैं।`;
  } else {
    prediction = `मुन्था ${munthaHouse}वें अनिष्ट भाव में होने से वर्ष में स्वास्थ्य के प्रति सजगता, व्यर्थ व्यय से बचाव एवं वाद-विवाद से दूर रहने की सलाह दी जाती है।`;
  }

  return {
    completedYears,
    munthaRashi,
    munthaRashiName: RASHI_NAMES_HINDI[munthaRashi - 1],
    munthaHouse,
    isFavorable,
    prediction,
  };
}

export function calculateVarsheshwara(
  birthLagnaRashi: number,
  varshLagnaRashi: number,
  munthaRashi: number,
  isDayBirth: boolean
): { varsheshwara: string; candidates: Record<string, string>; reason: string } {
  const janmaLagnaLord = RASHI_LORDS[birthLagnaRashi - 1];
  const varshLagnaLord = RASHI_LORDS[varshLagnaRashi - 1];
  const munthaLord = RASHI_LORDS[munthaRashi - 1];
  const dinaRatriLord = isDayBirth ? 'Sun' : 'Moon';
  // Authentic Tajika Neelakanthi elemental Tri-Rashi Pati (0=Fire, 1=Earth, 2=Air, 3=Water)
  const trirashiTable: Record<number, { day: string; night: string }> = {
    0: { day: 'Sun', night: 'Jupiter' },
    1: { day: 'Venus', night: 'Moon' },
    2: { day: 'Saturn', night: 'Mercury' },
    3: { day: 'Venus', night: 'Mars' },
  };
  const triEntry = trirashiTable[(varshLagnaRashi - 1) % 4];
  const trirashiLord = isDayBirth ? triEntry.day : triEntry.night;

  const candidates: Record<string, string> = {
    janmaLagnaLord,
    varshLagnaLord,
    munthaLord,
    dinaRatriLord,
    trirashiLord,
  };

  // Score candidate eligibility among the 5 Pancha Adhikaris
  const scores: Record<string, number> = {};
  for (const role of Object.values(candidates)) {
    scores[role] = (scores[role] ?? 0) + 1;
  }
  // Varsh Lagna Lord and Muntha Lord have natural priority in Tajika shastra
  scores[varshLagnaLord] = (scores[varshLagnaLord] ?? 0) + 1.5;
  scores[munthaLord] = (scores[munthaLord] ?? 0) + 1.2;

  let varsheshwara = varshLagnaLord;
  let maxScore = -1;
  for (const [cand, sc] of Object.entries(scores)) {
    if (sc > maxScore) {
      maxScore = sc;
      varsheshwara = cand;
    }
  }

  const reason = `ताजिक नीलकंठी पंच-अधिकार विचार: ${varsheshwara} सर्वाधिक पंचवर्गीय अधिकार प्राप्त कर वर्षेश (Lord of the Year) निर्धारित हुए हैं।`;

  return { varsheshwara, candidates, reason };
}

export function detectTajikaYogas(
  p1: { name: string; speed: number; nirayana: number },
  p2: { name: string; speed: number; nirayana: number }
): TajikaYoga[] {
  const yogas: TajikaYoga[] = [];

  const fast = Math.abs(p1.speed) >= Math.abs(p2.speed) ? p1 : p2;
  const slow = Math.abs(p1.speed) >= Math.abs(p2.speed) ? p2 : p1;

  const norm = (d: number) => ((d % 360) + 360) % 360;
  const signedWrap = (d: number) => {
    const r = ((d + 180) % 360 + 360) % 360 - 180;
    return r;
  };
  const rawDiff = norm(fast.nirayana - slow.nirayana);
  const relSpeed = fast.speed - slow.speed;

  const orbs = 8.5; // Average Tajika orb (Deeptamsha)

  // Check aspect types: 0 (Conj), 60 (Sextile), 90 (Square), 120 (Trine), 180 (Opp)
  const aspects: Array<{ target: number; type: TajikaYoga['aspectType']; fav: boolean }> = [
    { target: 0, type: 'Conjunction', fav: true },
    { target: 60, type: 'Sextile', fav: true },
    { target: 120, type: 'Trine', fav: true },
    { target: 90, type: 'Square', fav: false },
    { target: 180, type: 'Opposition', fav: false },
  ];

  for (const asp of aspects) {
    const candidates = asp.target === 0 || asp.target === 180 ? [asp.target] : [asp.target, 360 - asp.target];
    let bestErr = Infinity;
    for (const cand of candidates) {
      const err = signedWrap(rawDiff - cand);
      if (Math.abs(err) < Math.abs(bestErr)) bestErr = err;
    }
    if (Math.abs(bestErr) <= orbs) {
      // Applying (Ithasala) when relative motion closes the signed orb toward 0°
      const isApplying = Math.abs(bestErr) < 0.01 || bestErr * relSpeed < 0;
      if (isApplying) {
        yogas.push({
          name: 'इत्थशाल योग (Ithasala / Muthashila)',
          type: 'Ithasala',
          fastPlanet: fast.name,
          slowPlanet: slow.name,
          aspectType: asp.type,
          isFavorable: asp.fav,
          meaning: `शीघ्रगामी ग्रह ${fast.name} मंदगामी ग्रह ${slow.name} से दृष्टि संबंध बनाकर इत्थशाल योग बना रहा है: कार्य सिद्धि व सफलता सुनिश्चित है।`,
        });
      } else {
        yogas.push({
          name: 'ईशराफ योग (Esharpha / Musaripha)',
          type: 'Esharpha',
          fastPlanet: fast.name,
          slowPlanet: slow.name,
          aspectType: asp.type,
          isFavorable: false,
          meaning: `शीघ्रगामी ग्रह ${fast.name} आगे निकल चुका है (विच्छेदक संबंध): योजना में विलंब अथवा प्रयास व्यर्थ होने का संकेत।`,
        });
      }
    }
  }

  return yogas;
}

export function calculateSahams(
  sunNirayana: number,
  moonNirayana: number,
  lagnaNirayana: number,
  isDay: boolean,
  marsNirayana?: number,
  mercuryNirayana?: number
): SahamItem[] {
  const norm = (d: number) => {
    let r = d % 360;
    if (r < 0) r += 360;
    return r;
  };

  // Punya Saham: Moon - Sun + Lagna (Day) / Sun - Moon + Lagna (Night)
  const punya = isDay
    ? norm(moonNirayana - sunNirayana + lagnaNirayana)
    : norm(sunNirayana - moonNirayana + lagnaNirayana);

  // Vidya Saham: Sun - Moon + Lagna (Day) / Moon - Sun + Lagna (Night)
  const vidya = isDay
    ? norm(sunNirayana - moonNirayana + lagnaNirayana)
    : norm(moonNirayana - sunNirayana + lagnaNirayana);

  // Karma Saham: Mars - Mercury + Lagna (Day) / Mercury - Mars + Lagna (Night)
  const mars = marsNirayana ?? (sunNirayana + 60);
  const merc = mercuryNirayana ?? (sunNirayana + 15);
  const karma = isDay
    ? norm(mars - merc + lagnaNirayana)
    : norm(merc - mars + lagnaNirayana);

  const sahams = [
    { name: 'Punya Saham', hindi: 'पुण्य सहम (भाग्य)', deg: punya, sig: 'समस्त शुभ फल, दैवीय कृपा एवं भाग्य संवर्धन' },
    { name: 'Vidya Saham', hindi: 'विद्या सहम (ज्ञान)', deg: vidya, sig: 'उच्च शिक्षा, बुद्धि कौशल एवं परीक्षा सफलता' },
    { name: 'Karma Saham', hindi: 'कर्म सहम (आजीविका)', deg: karma, sig: 'व्यापार, नौकरी, पदोन्नति एवं सामाजिक प्रतिष्ठा' },
  ];

  return sahams.map((s) => {
    const rashi = Math.floor(s.deg / 30) + 1;
    const house = ((rashi - (Math.floor(lagnaNirayana / 30) + 1) + 12) % 12) + 1;
    return {
      name: s.name,
      nameHindi: s.hindi,
      nirayana: parseFloat(s.deg.toFixed(2)),
      rashi,
      rashiName: RASHI_NAMES_HINDI[rashi - 1],
      house,
      significance: s.sig,
    };
  });
}
