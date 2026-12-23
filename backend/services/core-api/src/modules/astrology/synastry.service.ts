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
import { RASHI_NAMES_EN, NAKSHATRA_NAMES_HINDI, DEG_PER_NAKSHATRA } from './engine/constants';
import {
  getVarna,
  getVashya,
  getTara,
  getYoni,
  getGrahaMaitri,
  getGana,
} from './engine/koota-scores';
import { getBhakoot, getNadi, SiderealMoon } from './engine/koota-dosha-scores';

function toSiderealMoon(moon: { longitude: number; rashi: number; nakshatra: number }): SiderealMoon {
  const degreesInNak = moon.longitude - moon.nakshatra * DEG_PER_NAKSHATRA;
  const pada = Math.min(4, Math.max(1, Math.floor(degreesInNak / (360 / 108)) + 1));
  return { longitude: moon.longitude, rashi: moon.rashi, nakshatra: moon.nakshatra, pada };
}

function calculateAshtakoot(
  boyMoon: { longitude: number; rashi: number; nakshatra: number },
  girlMoon: { longitude: number; rashi: number; nakshatra: number }
): { varna: number; vashya: number; tara: number; yoni: number; maitri: number; gana: number; bhakoot: number; nadi: number; totalScore: number; maxScore: number } {
  const varna = getVarna(boyMoon.rashi, girlMoon.rashi).score;
  const vashya = getVashya(boyMoon.rashi, girlMoon.rashi).score;
  const tara = getTara(boyMoon.nakshatra, girlMoon.nakshatra).score;
  const yoni = getYoni(boyMoon.nakshatra, girlMoon.nakshatra).score;
  const maitri = getGrahaMaitri(boyMoon.rashi, girlMoon.rashi).score;
  const gana = getGana(boyMoon.nakshatra, girlMoon.nakshatra).score;
  const bhakoot = getBhakoot(boyMoon.rashi, girlMoon.rashi).score;
  const nadi = getNadi(toSiderealMoon(boyMoon), toSiderealMoon(girlMoon)).score;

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

  const ashtakoot = calculateAshtakoot(boy.moon, girl.moon);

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