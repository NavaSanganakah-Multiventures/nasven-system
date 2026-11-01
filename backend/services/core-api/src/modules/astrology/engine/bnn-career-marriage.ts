/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — BNN Career & Marriage Predictions
 * Split from bnn-logic.ts (Rule 12 — 250 line file limit).
 * Ported from astrology-api reference: functions/utils/bnnLogic.js
 */

import { getBnnPositions } from './bnn-logic';

export interface BnnImpactRow {
  planet: string;
  relationship: string;
  effect: string;
}

function getCareerPlanetEffect(planet: string): string {
  const effects: Record<string, string> = {
    Sun: 'सरकारी नौकरी या उच्च पद पर आसीन होने की प्रबल संभावना',
    Moon: 'यात्रा, विदेश यात्रा या जलीय क्षेत्र से जुड़े कार्य में सफलता',
    Mars: 'तकनीकी, पुलिस, सेना या ऊर्जावान कार्यों से लाभ',
    Mercury: 'वाणिज्य, व्यापार, संचार या लेखा क्षेत्र में सफलता',
    Jupiter: 'शिक्षा, न्याय, धर्म या परामर्श के क्षेत्र में सफलता',
    Venus: 'कला, सौंदर्य, विलासिता या महिलाओं से संबंधित व्यवसाय में लाभ',
    Rahu: 'तकनीकी, विदेश, रहस्यमय या गैर-पारंपरिक कार्य क्षेत्र',
    Ketu: 'आध्यात्मिक, कंप्यूटर, या गुप्त विद्या से जुड़े कार्य',
  };
  return effects[planet] || '';
}

function getMarriagePlanetEffect(planet: string): string {
  const effects: Record<string, string> = {
    Sun: 'जीवनसाथी उच्च पदस्थ, स्वाभिमानी और प्रतिष्ठित होगा',
    Moon: 'जीवनसाथी भावुक, संवेदनशील और सुंदर होगा',
    Mars: 'जीवनसाथी ऊर्जावान, क्रोधी और तकनीकी क्षेत्र से जुड़ा होगा',
    Mercury: 'जीवनसाथी युवा, हंसमुख और बुद्धिमान होगा',
    Jupiter: 'जीवनसाथी ज्ञानी, धार्मिक और अच्छी सलाह देने वाला होगा',
    Venus: 'जीवनसाथी सुंदर, कलात्मक और विलासिता पसंद होगा',
    Saturn: 'जीवनसाथी परिपक्व, कर्मठ और आयु में बड़ा हो सकता है',
    Rahu: 'विवाह में गैर-पारंपरिक या अलग पृष्ठभूमि से जुड़ाव हो सकता है',
    Ketu: 'जीवनसाथी आध्यात्मिक, अंतर्मुखी और शांत स्वभाव का होगा',
  };
  return effects[planet] || '';
}

function collectImpacting(
  positions: Record<string, number>,
  fullPositions: Record<string, { name: string }>,
  karaka: string,
  effectFn: (planet: string) => string
): BnnImpactRow[] {
  const rows: BnnImpactRow[] = [];
  const karakaRashi = positions[karaka];

  for (const p in positions) {
    if (p === karaka) continue;
    const diff = Math.abs(karakaRashi - positions[p]);
    if (diff === 0 || diff === 4 || diff === 8) {
      rows.push({
        planet: `${fullPositions[p.toLowerCase()].name} (${p})`,
        relationship: diff === 0 ? 'युति (Conjunction)' : 'त्रिकोण संबंध (1-5-9)',
        effect: effectFn(p),
      });
    }
  }
  return rows;
}

export function getBhriguCareerAndMarriage(
  istDateString: string,
  gender: 'male' | 'female'
): {
  career: { karaka: string; impactingPlanets: BnnImpactRow[]; prediction: string };
  marriage: { karaka: string; impactingPlanets: BnnImpactRow[]; prediction: string };
} {
  const { positions, fullPositions } = getBnnPositions(istDateString);

  if (!positions['Saturn']) throw new Error('Saturn position not found');

  const careerImpactingPlanets = collectImpacting(
    positions,
    fullPositions,
    'Saturn',
    getCareerPlanetEffect
  );

  let careerPrediction = `कर्म कारक शनि गोचर और युति के आधार पर: `;
  if (careerImpactingPlanets.length > 0) {
    careerPrediction +=
      `आपके कर्म भाव पर ${careerImpactingPlanets.map((ip) => ip.planet).join(', ')} का प्रभाव है। ` +
      `परिणामस्वरूप: ` +
      careerImpactingPlanets.map((ip) => ip.effect).join(' तथा ') +
      `।`;
  } else {
    careerPrediction +=
      `कर्म भाव पर किसी विशेष ग्रह का त्रिकोण प्रभाव नहीं है। शनि की स्थिति के अनुसार करियर में स्थिरता के लिए निरंतर प्रयास आवश्यक है।`;
  }

  const marriageKaraka = gender === 'female' ? 'Mars' : 'Venus';
  const marriageImpactingPlanets = collectImpacting(
    positions,
    fullPositions,
    marriageKaraka,
    getMarriagePlanetEffect
  );

  let marriagePrediction = `विवाह कारक ${gender === 'female' ? 'मंगल' : 'शुक्र'} गोचर और युति के आधार पर: `;
  if (marriageImpactingPlanets.length > 0) {
    marriagePrediction +=
      `विवाह भाव पर ${marriageImpactingPlanets.map((ip) => ip.planet).join(', ')} का प्रभाव है। ` +
      `परिणामस्वरूप: ` +
      marriageImpactingPlanets.map((ip) => ip.effect).join(' तथा ') +
      `।`;
  } else {
    marriagePrediction +=
      `विवाह भाव पर किसी विशेष ग्रह का त्रिकोण प्रभाव नहीं है, अतः वैवाहिक जीवन सामान्य रहेगा।`;
  }

  return {
    career: { karaka: 'शनि (Saturn)', impactingPlanets: careerImpactingPlanets, prediction: careerPrediction },
    marriage: {
      karaka: gender === 'female' ? 'मंगल (Mars)' : 'शुक्र (Venus)',
      impactingPlanets: marriageImpactingPlanets,
      prediction: marriagePrediction,
    },
  };
}