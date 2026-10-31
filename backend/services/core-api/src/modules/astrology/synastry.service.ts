/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Deep Synastry Service
 * Ported from astrology-api reference: functions/api/matchmaking/synastry.js
 */

import {
  SYN_PLANETS,
  SYN_RASHI_LORDS,
  calculateProfile,
  getRelativeHouse,
  SynastryProfileInput,
} from './engine/synastry-profile';
import { RASHI_NAMES_EN, NAKSHATRA_NAMES_HINDI } from './engine/constants';

function getVarnaScore(boyRashi: number, girlRashi: number): number {
  const getVarna = (r: number) => {
    if ([3, 7, 11].includes(r)) return 0;
    if ([0, 4, 8].includes(r)) return 1;
    if ([1, 5, 9].includes(r)) return 2;
    return 3;
  };
  return getVarna(boyRashi) <= getVarna(girlRashi) ? 1 : 0;
}

function getTaraScore(boyNak: number, girlNak: number): number {
  const d1 = ((girlNak - boyNak + 27) % 27) + 1;
  const d2 = ((boyNak - girlNak + 27) % 27) + 1;
  const bTara = d1 % 9 || 9;
  const gTara = d2 % 9 || 9;
  const isBad = (t: number) => [3, 5, 7].includes(t);

  if (!isBad(bTara) && !isBad(gTara)) return 3;
  if (isBad(bTara) && isBad(gTara)) return 0;
  return 1.5;
}

function getNadiScore(boyNak: number, girlNak: number): number {
  const nadi = [0, 1, 2, 2, 1, 0, 0, 1, 2, 0, 1, 2, 2, 1, 0, 0, 1, 2, 0, 1, 2, 2, 1, 0, 0, 1, 2];
  return nadi[boyNak] === nadi[girlNak] ? 0 : 8;
}

function calculateAshtakoot(
  boyMoonRashi: number,
  boyMoonNakshatra: number,
  girlMoonRashi: number,
  girlMoonNakshatra: number
): { varna: number; vashya: number; tara: number; yoni: number; maitri: number; gana: number; bhakoot: number; nadi: number; totalScore: number; maxScore: number } {
  const varna = getVarnaScore(boyMoonRashi, girlMoonRashi);
  const tara = getTaraScore(boyMoonNakshatra, girlMoonNakshatra);
  const nadi = getNadiScore(boyMoonNakshatra, girlMoonNakshatra);

  const vashya = boyMoonRashi === girlMoonRashi ? 2 : 1;
  const yoni = 4;
  const maitri = Math.abs(boyMoonRashi - girlMoonRashi) % 12 === 0 ? 5 : 3;
  const gana = 6;
  const girlFromBoy = (girlMoonRashi - boyMoonRashi + 12) % 12;
  const bhakoot = girlFromBoy === 6 || girlFromBoy === 8 ? 0 : 7;

  const totalScore = varna + vashya + tara + yoni + maitri + gana + bhakoot + nadi;
  return { varna, vashya, tara, yoni, maitri, gana, bhakoot, nadi, totalScore, maxScore: 36 };
}

export function calculateDeepSynastry(
  boyProfileData: SynastryProfileInput,
  girlProfileData: SynastryProfileInput
): {
  ashtakootScore: number;
  ashtakootDetails: ReturnType<typeof calculateAshtakoot>;
  percentageScore: number;
  specialYogas: string[];
  planetsInSameHouse: Array<{ planet: string; house: number; description: string }>;
  boyDetails: Record<string, unknown>;
  girlDetails: Record<string, unknown>;
  synastryMapping: { boyLordInGirlChartHouse: number; girlLordInBoyChartHouse: number };
} {
  const boy = calculateProfile(boyProfileData);
  const girl = calculateProfile(girlProfileData);

  const ashtakoot = calculateAshtakoot(
    boy.moon.rashi,
    boy.moon.nakshatra,
    girl.moon.rashi,
    girl.moon.nakshatra
  );

  const planetsInSameHouse: Array<{ planet: string; house: number; description: string }> = [];
  for (const p of SYN_PLANETS) {
    if (boy.planets[p].house === girl.planets[p].house) {
      planetsInSameHouse.push({
        planet: p,
        house: boy.planets[p].house,
        description: `Both have ${p} in the ${boy.planets[p].house}th House.`,
      });
    }
  }

  const boyLordInGirlChart = getRelativeHouse(boy.saptamesh.planetDetails.rashi, girl.lagna.rashi);
  const girlLordInBoyChart = getRelativeHouse(girl.saptamesh.planetDetails.rashi, boy.lagna.rashi);

  let percentageScore = (ashtakoot.totalScore / 36) * 100;
  const specialYogas: string[] = [];
  const goodHouses = [1, 4, 5, 7, 9, 10, 11];

  if (goodHouses.includes(boyLordInGirlChart)) {
    percentageScore += 5;
    specialYogas.push(`Boy's Saptamesh (${boy.saptamesh.lord}) is in Girl's ${boyLordInGirlChart}th House (Auspicious).`);
  } else {
    percentageScore -= 5;
    specialYogas.push(`Boy's Saptamesh (${boy.saptamesh.lord}) is in Girl's ${boyLordInGirlChart}th House (Challenging).`);
  }

  if (goodHouses.includes(girlLordInBoyChart)) {
    percentageScore += 5;
    specialYogas.push(`Girl's Saptamesh (${girl.saptamesh.lord}) is in Boy's ${girlLordInBoyChart}th House (Auspicious).`);
  } else {
    percentageScore -= 5;
    specialYogas.push(`Girl's Saptamesh (${girl.saptamesh.lord}) is in Boy's ${girlLordInBoyChart}th House (Challenging).`);
  }

  const strongVenusSigns = [1, 6, 11];
  if (strongVenusSigns.includes(boy.venus.navamshaRashi)) {
    percentageScore += 3;
    specialYogas.push(`Boy's Venus is strong in Navamsha (D9).`);
  }
  if (strongVenusSigns.includes(girl.venus.navamshaRashi)) {
    percentageScore += 3;
    specialYogas.push(`Girl's Venus is strong in Navamsha (D9).`);
  }

  if (percentageScore > 100) percentageScore = 100;
  if (percentageScore < 0) percentageScore = 0;

  const mapProfile = (p: typeof boy): Record<string, unknown> => ({
    moonNakshatra: NAKSHATRA_NAMES_HINDI[p.moon.nakshatra],
    moonRashi: RASHI_NAMES_EN[p.moon.rashi],
    lagnaRashi: RASHI_NAMES_EN[p.lagna.rashi],
    lagnaNavamsha: RASHI_NAMES_EN[p.lagna.navamshaRashi],
    saptameshLord: p.saptamesh.lord,
    saptameshRashi: RASHI_NAMES_EN[p.saptamesh.planetDetails.rashi],
    saptameshNavamsha: RASHI_NAMES_EN[p.saptamesh.planetDetails.navamshaRashi],
    venusNavamsha: RASHI_NAMES_EN[p.venus.navamshaRashi],
    observer: p.observer,
    timestampUTC: p.timestamps.timestampUTC,
    timestampIST: p.timestamps.timestampIST,
  });

  return {
    ashtakootScore: ashtakoot.totalScore,
    ashtakootDetails: ashtakoot,
    percentageScore: parseFloat(percentageScore.toFixed(2)),
    specialYogas,
    planetsInSameHouse,
    boyDetails: mapProfile(boy),
    girlDetails: mapProfile(girl),
    synastryMapping: { boyLordInGirlChartHouse: boyLordInGirlChart, girlLordInBoyChartHouse: girlLordInBoyChart },
  };
}

export { SYN_RASHI_LORDS };