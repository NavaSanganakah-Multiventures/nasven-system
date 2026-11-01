/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — BNN (Bhrigu Nandi Nadi) Logic
 * Ported from astrology-api reference: functions/utils/bnnLogic.js
 */

import { getPlanetaryPositions, PlanetaryPositions } from './astro-logic';
import { parseISTtoUTC } from './astro-engine-core';

const BNN_PLANETS = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu'];
const RASHI_NAMES_HINDI = ['मेष', 'वृषभ', 'मिथुन', 'कर्क', 'सिंह', 'कन्या', 'तुला', 'वृश्चिक', 'धनु', 'मकर', 'कुंभ', 'मीन'];

export interface BnnPositions {
  positions: Record<string, number>;
  fullPositions: PlanetaryPositions;
}

export function getBnnPositions(istDateString: string): BnnPositions {
  const date = new Date(istDateString);
  const utcDate = parseISTtoUTC(
    date.getFullYear(),
    date.getMonth() + 1,
    date.getDate()
  );
  const fullPositions = getPlanetaryPositions(utcDate, 0, 0);

  const positions: Record<string, number> = {};
  for (const p of BNN_PLANETS) {
    const pos = fullPositions[p];
    if (pos) positions[p] = pos.rashiNum || 0;
  }
  return { positions, fullPositions };
}

function getRelationship(rashi1: number, rashi2: number): string | null {
  const diff = Math.abs(rashi1 - rashi2);
  if (diff === 0) return 'युति (Conjunction)';
  if (diff === 4 || diff === 8) return 'त्रिकोण संबंध (1-5-9)';
  if (diff === 6) return 'सप्तम दृष्टि (7th)';
  if (diff === 1 || diff === 11) return '2-12 संबंध';
  return null;
}

const BNN_YOGA_DEFINITIONS = [
  {
    planets: ['Jupiter', 'Venus'],
    yogaName: 'जीव-धन योग',
    prediction: 'जातक के जीवन में अपार धन और सुख-सुविधाओं की प्राप्ति होगी। विवाह के बाद भाग्योदय निश्चित है।',
  },
  {
    planets: ['Saturn', 'Mars'],
    yogaName: 'कर्म-बाधा योग',
    prediction: 'करियर में बार-बार रुकावटें और संघर्ष देखने को मिलेगा। तकनीकी या इंजीनियरिंग क्षेत्र में सफलता मिल सकती है।',
  },
  {
    planets: ['Saturn', 'Ketu'],
    yogaName: 'मोक्ष-कर्म योग',
    prediction: 'करियर में आध्यात्मिक झुकाव या वैराग्य रहेगा। पारंपरिक कार्यों से दूर रहकर नए मार्ग खोजने होंगे।',
  },
  {
    planets: ['Mercury', 'Venus'],
    yogaName: 'वाणिज्य-धन योग',
    prediction: 'व्यापार और वाणिज्य में अपार सफलता प्राप्त होगी। संचार और कला के क्षेत्र से लाभ होगा।',
  },
  {
    planets: ['Jupiter', 'Moon'],
    yogaName: 'गजकेसरी योग (BNN)',
    prediction: 'समाज में मान-सम्मान, प्रतिष्ठा और माता से विशेष सुख प्राप्त होगा। जातक बुद्धिमान और ज्ञानी होगा।',
  },
  {
    planets: ['Sun', 'Mercury'],
    yogaName: 'बुधादित्य योग (BNN)',
    prediction: 'बुद्धि तीक्ष्ण होगी, शिक्षा और सरकारी कार्यों में विशेष लाभ मिलेगा। जातक प्रभावशाली वक्ता होगा।',
  },
];

export function getBhriguYogas(istDateString: string): {
  planetaryPositions: Record<string, string>;
  bhriguYogas: Array<{ planetsInvolved: string; relationship: string; yogaName: string; prediction: string }>;
} {
  const { positions, fullPositions } = getBnnPositions(istDateString);
  const bhriguYogas: Array<{ planetsInvolved: string; relationship: string; yogaName: string; prediction: string }> = [];

  const rashiPositionsFormatted: Record<string, string> = {};
  for (const p in positions) {
    rashiPositionsFormatted[p] = fullPositions[p.toLowerCase()].rashiName;
  }

  for (const yogaDef of BNN_YOGA_DEFINITIONS) {
    const p1 = yogaDef.planets[0];
    const p2 = yogaDef.planets[1];

    if (positions[p1] && positions[p2]) {
      const rel = getRelationship(positions[p1], positions[p2]);
      if (rel) {
        bhriguYogas.push({
          planetsInvolved: `${fullPositions[p1.toLowerCase()].name} (${p1}) और ${fullPositions[p2.toLowerCase()].name} (${p2})`,
          relationship: rel,
          yogaName: yogaDef.yogaName,
          prediction: yogaDef.prediction,
        });
      }
    }
  }

  return { planetaryPositions: rashiPositionsFormatted, bhriguYogas };
}

function getPlanetEffect(planet: string): string {
  const effects: Record<string, string> = {
    Sun: 'मान-सम्मान में वृद्धि, सरकारी या पिता से जुड़े कार्यों में लाभ',
    Moon: 'स्थान परिवर्तन, मानसिक विचार-विमर्श या माता के जीवन में बदलाव',
    Mars: 'अहंकार, ऊर्जा में वृद्धि, भाई से संबंधित घटनाएँ या कोई नई तकनीक का आरम्भ',
    Mercury: 'शिक्षा, नए मित्र, व्यापारिक बुद्धि या कोई नया कौशल सीखना',
    Venus: 'धन लाभ, विवाह या स्त्री से जुड़ी शुभ घटनाएँ, सुख-सुविधाओं में वृद्धि',
    Saturn: 'कर्म क्षेत्र में नई ज़िम्मेदारी, कार्य में मेहनत और स्थिरता',
    Rahu: 'अचानक बड़े बदलाव, भ्रम, विदेश या दूर स्थान से जुड़ी घटनाएँ',
    Ketu: 'आध्यात्मिक झुकाव, वर्तमान स्थिति से वैराग्य या कुछ छूटने का एहसास',
  };
  return effects[planet] || '';
}

export function getBhriguTiming(
  istDateString: string,
  targetAge: number
): {
  targetAge: number;
  progressedJupiterSign: string;
  impactingPlanets: Array<{ planet: string; relationship: string; effect: string }>;
  prediction: string;
} {
  const { positions, fullPositions } = getBnnPositions(istDateString);

  if (!positions['Jupiter']) throw new Error('Jupiter position not found');
  const natalJupiterRashi = positions['Jupiter'];

  let progressedJupiterRashi = natalJupiterRashi + (targetAge % 12);
  if (progressedJupiterRashi > 12) progressedJupiterRashi -= 12;
  const progressedSignName = RASHI_NAMES_HINDI[progressedJupiterRashi - 1];

  const impactingPlanets: Array<{ planet: string; relationship: string; effect: string }> = [];

  for (const p in positions) {
    if (p === 'Jupiter') continue;
    const diff = Math.abs(progressedJupiterRashi - positions[p]);
    const relationship = diff === 0 ? 'युति (Conjunction)' : diff === 4 || diff === 8 ? 'त्रिकोण संबंध (1-5-9)' : null;
    if (relationship) {
      impactingPlanets.push({
        planet: `${fullPositions[p.toLowerCase()].name} (${p})`,
        relationship,
        effect: getPlanetEffect(p),
      });
    }
  }

  let prediction = `आयु ${targetAge} वर्ष में प्रोग्रेस्ड गुरु (Jiva Karaka) ${progressedSignName} राशि में गोचर करेगा। `;
  if (impactingPlanets.length > 0) {
    prediction +=
      `इस वर्ष निम्न ग्रहों का प्रभाव जीवन पर रहेगा: ` +
      impactingPlanets.map((ip) => `${ip.planet} (${ip.relationship})`).join(', ') +
      `। परिणामस्वरूप: ` +
      impactingPlanets.map((ip) => ip.effect).join(' तथा ') +
      `।`;
  } else {
    prediction += `इस वर्ष किसी विशेष ग्रह का त्रिकोण या युति प्रभाव नहीं है, अतः वर्ष सामान्य और शांतिपूर्ण रहेगा।`;
  }

  return { targetAge, progressedJupiterSign: progressedSignName, impactingPlanets, prediction };
}