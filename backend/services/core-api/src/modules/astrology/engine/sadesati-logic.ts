/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Shani Sade Sati & Dhaiya Calculation Engine
 * Accurate 3-Phase Sade Sati, Kantaka Shani & Ashtama Shani Lifecycle Tracker.
 * Rule 12 compliant: Sub-250 lines modular core.
 */

import { RASHI_NAMES_HINDI } from './constants';

export interface SadeSatiPhase {
  phaseName: string;
  phaseNumber: 1 | 2 | 3;
  signIndex: number;
  signName: string;
  approxStartYear: number;
  approxEndYear: number;
  description: string;
  remedies: string[];
}

export interface SadeSatiCycle {
  cycleNumber: number;
  cycleName: string;
  ageSpan: string;
  phases: SadeSatiPhase[];
}

export interface CurrentSadeSatiStatus {
  isUnderSadeSati: boolean;
  isUnderDhaiya: boolean;
  statusText: string;
  currentTransitRashi: { index: number; name: string };
  currentPhase: string | null;
  dhaiyaType: 'Kantaka (4th)' | 'Ashtama (8th)' | 'None';
  recommendations: string[];
}

export function calculateSadeSatiLifecycle(
  natalMoonRashi: number,
  birthYear: number
): SadeSatiCycle[] {
  const cycles: SadeSatiCycle[] = [];
  const saturnPeriodYears = 29.457; // Saturn orbital period
  const yearsPerSign = saturnPeriodYears / 12.0; // ~2.455 years

  // Base Saturn approximate sign at 1900.0 was Sagittarius (9)
  // Or relative to birth year:
  const birthSaturnRashi = ((((Math.floor((birthYear - 1900) / yearsPerSign) + 9 - 1) % 12) + 12) % 12) + 1;

  for (let cycle = 1; cycle <= 3; cycle++) {
    // 12th from natal Moon
    const rashiPhase1 = ((natalMoonRashi - 2 + 12) % 12) + 1;
    const rashiPhase2 = natalMoonRashi;
    const rashiPhase3 = (natalMoonRashi % 12) + 1;

    // Distance from birth Saturn to phase 1 rashi
    const distToPhase1 = ((rashiPhase1 - birthSaturnRashi + 12) % 12);
    const cycleStartAge = (cycle - 1) * saturnPeriodYears + (distToPhase1 * yearsPerSign);
    const startYear = Math.round(birthYear + cycleStartAge);

    const p1End = parseFloat((startYear + yearsPerSign).toFixed(1));
    const p2End = parseFloat((p1End + yearsPerSign).toFixed(1));
    const p3End = parseFloat((p2End + yearsPerSign).toFixed(1));

    const phases: SadeSatiPhase[] = [
      {
        phaseName: 'प्रथम चरण (उदय / Rising Phase)',
        phaseNumber: 1,
        signIndex: rashiPhase1,
        signName: RASHI_NAMES_HINDI[rashiPhase1 - 1],
        approxStartYear: startYear,
        approxEndYear: Math.round(p1End),
        description: 'द्वादश भावस्थ शनि: अनावश्यक व्यय, मानसिक चिंता, विदेश गमन एवं निद्रा में व्यवधान।',
        remedies: ['शनिवार को तेल का छायादान करें', 'हनुमान चालीसा का नित्य पाठ करें'],
      },
      {
        phaseName: 'द्वितीय चरण (शिखर / Peak Phase)',
        phaseNumber: 2,
        signIndex: rashiPhase2,
        signName: RASHI_NAMES_HINDI[rashiPhase2 - 1],
        approxStartYear: Math.round(p1End),
        approxEndYear: Math.round(p2End),
        description: 'जन्म राशि पर शनि: शारीरिक श्रम, जीवन में आमूलचूल परिवर्तन, धैर्य एवं कर्म परीक्षा।',
        remedies: ['दशरथकृत शनि स्तोत्र का पाठ', 'लोहे के छल्ले की धारण, गरीबों को अन्न दान'],
      },
      {
        phaseName: 'तृतीय चरण (अस्त / Setting Phase)',
        phaseNumber: 3,
        signIndex: rashiPhase3,
        signName: RASHI_NAMES_HINDI[rashiPhase3 - 1],
        approxStartYear: Math.round(p2End),
        approxEndYear: Math.round(p3End),
        description: 'द्वितीय भावस्थ शनि: आर्थिक संतुलन की पुनर्प्राप्ति, पारिवारिक संबंधों में सुधार।',
        remedies: ['पीपल वृक्ष में जल व सरसों के तेल का दीपक', 'शनि बीज मंत्र जप'],
      },
    ];

    cycles.push({
      cycleNumber: cycle,
      cycleName: cycle === 1 ? 'प्रथम चक्र (बाल्यावस्था/युवावस्था)' : cycle === 2 ? 'द्वितीय चक्र (प्रौढ़ावस्था)' : 'तृतीय चक्र (वृद्धावस्था)',
      ageSpan: `${Math.round(cycleStartAge)} - ${Math.round(cycleStartAge + 7.5)} वर्ष`,
      phases,
    });
  }

  return cycles;
}

export function getCurrentSadeSatiStatus(
  natalMoonRashi: number,
  currentSaturnRashi: number
): CurrentSadeSatiStatus {
  const diffFromMoon = ((currentSaturnRashi - natalMoonRashi + 12) % 12) + 1;

  let isUnderSadeSati = false;
  let isUnderDhaiya = false;
  let currentPhase: string | null = null;
  let dhaiyaType: CurrentSadeSatiStatus['dhaiyaType'] = 'None';
  let statusText = 'वर्तमान में जातक पर शनि साढ़े साती अथवा ढैया का कोई प्रभाव नहीं है।';

  if (diffFromMoon === 12) {
    isUnderSadeSati = true;
    currentPhase = 'प्रथम चरण (Rising / उदय)';
    statusText = 'जातक पर वर्तमान में शनि साढ़े साती का प्रथम चरण (उदय) चल रहा है।';
  } else if (diffFromMoon === 1) {
    isUnderSadeSati = true;
    currentPhase = 'द्वितीय चरण (Peak / शिखर)';
    statusText = 'जातक पर वर्तमान में शनि साढ़े साती का द्वितीय चरण (शिखर) चल रहा है।';
  } else if (diffFromMoon === 2) {
    isUnderSadeSati = true;
    currentPhase = 'तृतीय चरण (Setting / अस्त)';
    statusText = 'जातक पर वर्तमान में शनि साढ़े साती का तृतीय चरण (अस्त) चल रहा है।';
  } else if (diffFromMoon === 4) {
    isUnderDhaiya = true;
    dhaiyaType = 'Kantaka (4th)';
    statusText = 'जातक पर वर्तमान में शनि की कंटक ढैया (चतुर्थ भाव) का प्रभाव है।';
  } else if (diffFromMoon === 8) {
    isUnderDhaiya = true;
    dhaiyaType = 'Ashtama (8th)';
    statusText = 'जातक पर वर्तमान में शनि की अष्टम ढैया का प्रभाव है।';
  }

  const recommendations = isUnderSadeSati || isUnderDhaiya
    ? [
        'प्रतिदिन हनुमान चालीसा अथवा सुंदरकांड का पाठ करें।',
        'प्रत्येक शनिवार को पीपल के वृक्ष के नीचे सरसों के तेल का दीपक प्रज्वलित करें।',
        'काले तिल, उड़द की दाल, काले वस्त्र अथवा लोहे की वस्तुओं का जरूरतमंदों को दान करें।',
        'कर्म शुद्धि रखें, किसी के साथ अन्याय अथवा छल से बचें।',
      ]
    : ['शनि का सामान्य गोचर अनुकूल है। शुभ कर्मों में संलग्न रहें।'];

  return {
    isUnderSadeSati,
    isUnderDhaiya,
    statusText,
    currentTransitRashi: {
      index: currentSaturnRashi,
      name: RASHI_NAMES_HINDI[currentSaturnRashi - 1],
    },
    currentPhase,
    dhaiyaType,
    recommendations,
  };
}
