/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Jaimini Upadesha Sutras Engine
 * Chara Karakas (AK-DK), Karakamsha, Arudha Padas (AL, UL, A1-A12) & Chara Dasha.
 * Rule 12 compliant: Sub-250 lines modular core.
 */

import { RASHI_NAMES_HINDI } from './constants';
import { PlanetaryPositionsMap } from './yogas-logic';

export interface CharaKaraka {
  code: 'AK' | 'AmK' | 'BK' | 'MK' | 'PK' | 'GK' | 'DK';
  nameHindi: string;
  nameEn: string;
  planet: string;
  nirayana: number;
  degreeInSign: number;
  signIndex: number;
  signName: string;
  significance: string;
}

export interface ArudhaResult {
  house: number;
  code: string;
  name: string;
  signIndex: number;
  signName: string;
  signLord: string;
}

const RASHI_LORDS_NAMES = [
  'मंगल', 'शुक्र', 'बुध', 'चंद्र', 'सूर्य', 'बुध',
  'शुक्र', 'मंगल', 'गुरु', 'शनि', 'शनि', 'गुरु',
];

const KARAKA_METAS: Array<{ code: CharaKaraka['code']; hindi: string; en: string; sig: string }> = [
  { code: 'AK', hindi: 'आत्मकारक', en: 'Atmakaraka', sig: 'आत्मा, जीवन लक्ष्य, सर्वोच्च आध्यात्मिक मार्गदर्शक' },
  { code: 'AmK', hindi: 'अमात्यकारक', en: 'Amatyakaraka', sig: 'आजीविका, पद, प्रतिष्ठा, बुद्धि एवं कर्मक्षेत्र' },
  { code: 'BK', hindi: 'भ्रातृकारक', en: 'Bhratrukaraka', sig: 'गुरु, सहोदर, पराक्रम, मार्गदर्शक' },
  { code: 'MK', hindi: 'मातृकारक', en: 'Matrukaraka', sig: 'माता, अंतःकरण, गृह, सुख व प्रारंभिक शिक्षा' },
  { code: 'PK', hindi: 'पुत्रकारक', en: 'Putrakaraka', sig: 'संतान, सृजनशीलता, पूर्वपुण्य, मंत्र सिद्धि' },
  { code: 'GK', hindi: 'ज्ञातिकारक', en: 'Gnatikaraka', sig: 'शत्रु, रोग, ऋण, संघर्ष, संबंधी व अवरोध' },
  { code: 'DK', hindi: 'दारकारक', en: 'Darakaraka', sig: 'जीवनसाथी, वैवाहिक सुख, साझेदारी व व्यापार' },
];

export function calculateCharaKarakas(planets: PlanetaryPositionsMap): CharaKaraka[] {
  const eligible = ['sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn'];
  const list: Array<{ planet: string; nirayana: number; deg: number; rashi: number }> = [];

  for (const p of eligible) {
    if (!planets[p]) continue;
    const nirayana = planets[p].nirayana;
    const deg = nirayana % 30;
    const rashi = Math.floor(nirayana / 30) + 1;
    list.push({ planet: p, nirayana, deg, rashi });
  }

  // Sort descending by degree in sign (0° to 30°)
  list.sort((a, b) => b.deg - a.deg);

  return list.slice(0, 7).map((item, index) => {
    const meta = KARAKA_METAS[index];
    return {
      code: meta.code,
      nameHindi: meta.hindi,
      nameEn: meta.en,
      planet: item.planet.toUpperCase(),
      nirayana: parseFloat(item.nirayana.toFixed(4)),
      degreeInSign: parseFloat(item.deg.toFixed(4)),
      signIndex: item.rashi,
      signName: RASHI_NAMES_HINDI[item.rashi - 1],
      significance: meta.sig,
    };
  });
}

export function calculateArudhaPadas(
  lagnaRashi: number,
  planets: PlanetaryPositionsMap
): ArudhaResult[] {
  const results: ArudhaResult[] = [];
  const planetKeys = ['sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn'];
  const rashiLords = [2, 5, 3, 1, 0, 3, 5, 2, 4, 6, 6, 4]; // 0-based lords (0:Sun..6:Sat)

  for (let house = 1; house <= 12; house++) {
    const houseSign = ((lagnaRashi - 1 + (house - 1)) % 12) + 1; // 1-12
    const lordIdx = rashiLords[houseSign - 1];
    const lordKey = planetKeys[lordIdx];
    const lordRashi = planets[lordKey] ? planets[lordKey].rashi : houseSign;

    // Distance from house to its lord
    let dist = ((lordRashi - houseSign + 12) % 12) + 1;

    // Jaimini Exception: If lord in same house (dist 1) -> 10th; if 7th (dist 7) -> 4th (10th from 7th)
    let arudhaSign: number;
    if (dist === 1) {
      arudhaSign = ((houseSign - 1 + 9) % 12) + 1; // 10th from house
    } else if (dist === 7) {
      arudhaSign = ((houseSign - 1 + 3) % 12) + 1; // 4th from house
    } else {
      arudhaSign = ((lordRashi - 1 + (dist - 1)) % 12) + 1;
    }

    const code = house === 1 ? 'AL' : house === 12 ? 'UL' : `A${house}`;
    const name = house === 1 ? 'आरूढ़ लग्न (Arudha Lagna)' : house === 12 ? 'उपपद लग्न (Upapada Lagna)' : `आरूढ़ भाव ${house}`;

    results.push({
      house,
      code,
      name,
      signIndex: arudhaSign,
      signName: RASHI_NAMES_HINDI[arudhaSign - 1],
      signLord: RASHI_LORDS_NAMES[arudhaSign - 1],
    });
  }

  return results;
}

export function calculateKarakamsha(ak: CharaKaraka): { signIndex: number; signName: string; navamshaPada: number } {
  const deg = ak.degreeInSign;
  const navamshaIndex = Math.floor(deg / (30 / 9)); // 0-8
  const element = (ak.signIndex - 1) % 4; // 0:Fire, 1:Earth, 2:Air, 3:Water
  const startSigns = [0, 9, 6, 3]; // Aries, Capricorn, Libra, Cancer
  const navamshaRashi = ((startSigns[element] + navamshaIndex) % 12) + 1;

  return {
    signIndex: navamshaRashi,
    signName: RASHI_NAMES_HINDI[navamshaRashi - 1],
    navamshaPada: navamshaIndex + 1,
  };
}
