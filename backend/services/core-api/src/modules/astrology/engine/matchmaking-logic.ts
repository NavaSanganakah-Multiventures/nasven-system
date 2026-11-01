/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Advanced Ashtakoot Milan Calculation
 * Ported from astrology-api reference: functions/utils/matchmakingLogic.js
 */

import * as Astronomy from 'astronomy-engine';
import { RASHI_NAMES_HINDI, NAKSHATRA_NAMES_HINDI, DEG_PER_NAKSHATRA } from './constants';
import { parseISTtoUTC, getLahiriAyanamsa, normalizeAngle } from './astro-engine-core';
import {
  KootaResult,
  getVarna,
  getVashya,
  getTara,
  getYoni,
  getGrahaMaitri,
  getGana,
} from './koota-scores';
import { SiderealMoon, getBhakoot, getNadi } from './koota-dosha-scores';

export interface MatchProfile {
  dateIST: string;
  lat?: number;
  lon?: number;
}

export interface AshtakootResult {
  boyDetails: { moonSign: string; nakshatra: string; pada: number };
  girlDetails: { moonSign: string; nakshatra: string; pada: number };
  ashtakootScore: Record<string, KootaResult>;
  totalScore: number;
  finalConclusion: string;
}

/** Exact sidereal Moon position (rashi 0-11, nakshatra 0-26, pada 1-4). */
export function getSiderealMoon(dateUTC: Date): SiderealMoon {
  const time = new Astronomy.AstroTime(dateUTC);
  const vec = Astronomy.GeoVector(Astronomy.Body.Moon, time, true);
  const ecl = Astronomy.Ecliptic(vec);

  const ayanamsa = getLahiriAyanamsa(dateUTC);
  const siderealLon = normalizeAngle(ecl.elon - ayanamsa);

  const rashi = Math.floor(siderealLon / 30);
  const nakshatra = Math.floor(siderealLon / DEG_PER_NAKSHATRA);

  const nakshatraStart = nakshatra * DEG_PER_NAKSHATRA;
  const degreesInNakshatra = siderealLon - nakshatraStart;
  const pada = Math.floor(degreesInNakshatra / (360 / 108)) + 1;

  return {
    longitude: parseFloat(siderealLon.toFixed(4)),
    rashi,
    nakshatra,
    pada,
  };
}

/** Parses reference dateIST format "DD/MM/YYYY, HH:MM:SS AM/PM" into UTC. */
export function parseProfileDateIST(istDateStr: string): Date {
  const [datePart, timePart] = istDateStr.split(', ');
  const [day, month, year] = datePart.split('/').map(Number);
  const [time, modifier] = timePart.split(' ');
  let [hours, minutes, seconds] = time.split(':').map(Number);

  if (modifier.toUpperCase() === 'PM' && hours < 12) hours += 12;
  else if (modifier.toUpperCase() === 'AM' && hours === 12) hours = 0;

  return parseISTtoUTC(year, month, day, hours, minutes, seconds);
}

export function getFinalConclusion(
  totalScore: number,
  kootDetails: Record<string, KootaResult>
): string {
  if (totalScore < 18) {
    return 'कुल अंक १८ से कम होने के कारण यह मिलान ज्योतिषीय दृष्टि से वर्जित (अशुभ) माना जाता है। विवाह की अनुशंसा नहीं की जाती।';
  }

  const warnings: string[] = [];
  if (kootDetails.nadi.hasDosha) warnings.push('नाड़ी दोष');
  if (kootDetails.bhakoot.hasDosha) warnings.push('भकूट दोष');
  if (kootDetails.gana.hasDosha) warnings.push('गण दोष');

  const pariharas: string[] = [];
  if (kootDetails.nadi.pariharaApplied) pariharas.push('नाड़ी दोष का परिहार');
  if (kootDetails.bhakoot.pariharaApplied) pariharas.push('भकूट दोष का परिहार');

  if (warnings.length > 0) {
    return `कुल अंक (${totalScore}) पर्याप्त हैं, परंतु ${warnings.join(' और ')} उपस्थित होने के कारण यह एक मध्यम मिलान है। किसी विद्वान ज्योतिषी से सूक्ष्म कुण्डली विश्लेषण आवश्यक है।`;
  }
  if (pariharas.length > 0) {
    return `विवाह के लिए यह मिलान अत्यंत शुभ है। यद्यपि प्रारंभिक दोष थे, परंतु ${pariharas.join(' तथा ')} होने के कारण वैवाहिक जीवन में तालमेल और सुख उत्तम रहेगा।`;
  }
  if (totalScore >= 28) {
    return 'विवाह के लिए यह मिलान अति उत्तम और भाग्यशाली है। सर्वगुण संपन्न मिलान।';
  }
  return 'यह एक अनुकूल और शुभ मिलान है। वैवाहिक जीवन सुखमय रहेगा।';
}

export function calculateAdvancedAshtakootMilan(
  boyProfile: MatchProfile,
  girlProfile: MatchProfile
): AshtakootResult {
  const boyDateUTC = parseProfileDateIST(boyProfile.dateIST);
  const girlDateUTC = parseProfileDateIST(girlProfile.dateIST);

  const boyMoon = getSiderealMoon(boyDateUTC);
  const girlMoon = getSiderealMoon(girlDateUTC);

  const ashtakootScore = {
    varna: getVarna(boyMoon.rashi, girlMoon.rashi),
    vashya: getVashya(boyMoon.rashi, girlMoon.rashi),
    tara: getTara(boyMoon.nakshatra, girlMoon.nakshatra),
    yoni: getYoni(boyMoon.nakshatra, girlMoon.nakshatra),
    grahaMaitri: getGrahaMaitri(boyMoon.rashi, girlMoon.rashi),
    gana: getGana(boyMoon.nakshatra, girlMoon.nakshatra),
    bhakoot: getBhakoot(boyMoon.rashi, girlMoon.rashi),
    nadi: getNadi(boyMoon, girlMoon),
  };

  const totalScore = Object.values(ashtakootScore).reduce((sum, k) => sum + k.score, 0);

  return {
    boyDetails: {
      moonSign: RASHI_NAMES_HINDI[boyMoon.rashi],
      nakshatra: NAKSHATRA_NAMES_HINDI[boyMoon.nakshatra],
      pada: boyMoon.pada,
    },
    girlDetails: {
      moonSign: RASHI_NAMES_HINDI[girlMoon.rashi],
      nakshatra: NAKSHATRA_NAMES_HINDI[girlMoon.nakshatra],
      pada: girlMoon.pada,
    },
    ashtakootScore,
    totalScore,
    finalConclusion: getFinalConclusion(totalScore, ashtakootScore),
  };
}