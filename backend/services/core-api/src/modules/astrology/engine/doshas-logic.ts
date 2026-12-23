/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Classical Vedic Doshas & Pariharas Engine
 * Brihat Parashara Hora Shastra Manglik, Kaal Sarp, Kemdruma & Pitra Doshas.
 * Rule 12 compliant: Sub-250 lines modular core.
 */

import { PlanetaryPositionsMap } from './yogas-logic';

export interface ManglikAnalysis {
  hasManglik: boolean;
  severity: 'None' | 'Mild' | 'Moderate' | 'High';
  fromLagna: { house: number; isManglik: boolean };
  fromMoon: { house: number; isManglik: boolean };
  fromVenus: { house: number; isManglik: boolean };
  pariharas: string[];
  effectiveConclusion: string;
}

export interface KaalSarpAnalysis {
  hasKaalSarp: boolean;
  type: string;
  category: 'Udit' | 'Anudit' | 'Partial' | 'None';
  description: string;
  remedy: string;
}

export interface GeneralDoshasAnalysis {
  kemdruma: { hasDosha: boolean; isCancelled: boolean; note: string };
  guruChandal: { hasDosha: boolean; note: string };
  shrapit: { hasDosha: boolean; note: string };
  angarak: { hasDosha: boolean; note: string };
  pitraDosha: { hasDosha: boolean; note: string };
}

const MANGLIK_HOUSES = [1, 4, 7, 8, 12];

export function analyzeManglikDosha(
  planets: PlanetaryPositionsMap,
  lagnaRashi: number
): ManglikAnalysis {
  if (!planets['mars']) {
    return {
      hasManglik: false,
      severity: 'None',
      fromLagna: { house: 0, isManglik: false },
      fromMoon: { house: 0, isManglik: false },
      fromVenus: { house: 0, isManglik: false },
      pariharas: [],
      effectiveConclusion: 'मंगल ग्रह की स्थिति अनुपलब्ध है।',
    };
  }

  const marsRashi = planets['mars'].rashi;
  const hLagna = ((marsRashi - lagnaRashi + 12) % 12) + 1;
  const hMoon = planets['moon'] ? ((marsRashi - planets['moon'].rashi + 12) % 12) + 1 : 0;
  const hVenus = planets['venus'] ? ((marsRashi - planets['venus'].rashi + 12) % 12) + 1 : 0;

  const mFromLagna = MANGLIK_HOUSES.includes(hLagna);
  const mFromMoon = MANGLIK_HOUSES.includes(hMoon);
  const mFromVenus = MANGLIK_HOUSES.includes(hVenus);

  const pariharas: string[] = [];
  let hasLagnaParihara = false;
  let hasGlobalParihara = false;

  // Classical Manglik Pariharas (Exceptions per Muhurta Chintamani)
  if (hLagna === 1 && marsRashi === 1) { hasLagnaParihara = true; pariharas.push('मेष राशि में लग्नस्थ मंगल होने से दोष निरस्त होता है।'); }
  if (hLagna === 4 && marsRashi === 8) { hasLagnaParihara = true; pariharas.push('वृश्चिक राशि में चतुर्थस्थ मंगल होने से मांगलिक दोष शून्य होता है।'); }
  if (hLagna === 7 && marsRashi === 10) { hasLagnaParihara = true; pariharas.push('मकर राशि (उच्च) में सप्तमस्थ मंगल होने से दोष भंग होता है।'); }
  if (hLagna === 8 && marsRashi === 9) { hasLagnaParihara = true; pariharas.push('धनु राशि में अष्टमस्थ मंगल मांगलिक दोष कारक नहीं होता।'); }
  if (hLagna === 12 && marsRashi === 11) { hasLagnaParihara = true; pariharas.push('कुंभ राशि में व्ययस्थ मंगल दोष रहित माना गया है।'); }

  if (planets['jupiter']) {
    const jupDiff = ((marsRashi - planets['jupiter'].rashi) % 12 + 12) % 12;
    if (jupDiff === 0 || jupDiff === 4 || jupDiff === 6 || jupDiff === 8) {
      hasGlobalParihara = true;
      pariharas.push('गुरु की मंगल पर युति अथवा दृष्टि होने से मांगलिक दोष का पूर्ण परिहार हो जाता है।');
    }
  }

  const effectiveLagna = mFromLagna && !hasLagnaParihara;
  const count = hasGlobalParihara ? 0 : (effectiveLagna ? 1 : 0) + (mFromMoon ? 1 : 0) + (mFromVenus ? 1 : 0);
  const hasManglik = count > 0;
  let severity: 'None' | 'Mild' | 'Moderate' | 'High' = 'None';
  if (count === 1) severity = 'Mild';
  else if (count === 2) severity = 'Moderate';
  else if (count >= 3) severity = 'High';

  return {
    hasManglik,
    severity,
    fromLagna: { house: hLagna, isManglik: mFromLagna },
    fromMoon: { house: hMoon, isManglik: mFromMoon },
    fromVenus: { house: hVenus, isManglik: mFromVenus },
    pariharas,
    effectiveConclusion: hasManglik
      ? `जातक मांगलिक है (${severity} तीव्रता)। विवाह पूर्व कुंडली मिलान आवश्यक है।`
      : pariharas.length > 0
        ? `यद्यपि मंगल भाव स्थिति से मांगलिक लक्षण हैं, परंतु ${pariharas[0]} अतः प्रभाव क्षीण है।`
        : 'जातक मांगलिक दोष से पूर्णतः मुक्त है।',
  };
}

const KAAL_SARP_TYPES = [
  'अनंत कालसर्प (Anant)', 'कुलिक कालसर्प (Kulik)', 'वासुकी कालसर्प (Vasuki)',
  'शंखपाल कालसर्प (Shankhpal)', 'पद्म कालसर्प (Padma)', 'महापद्म कालसर्प (Mahapadma)',
  'तक्षक कालसर्प (Takshak)', 'कर्कोटक कालसर्प (Karkotak)', 'शंखचूड़ कालसर्प (Shankhachood)',
  'घातक कालसर्प (Ghatak)', 'विषधर कालसर्प (Vishdhar)', 'शेषनाग कालसर्प (Sheshnag)',
];

export function analyzeKaalSarpDosha(
  planets: PlanetaryPositionsMap,
  lagnaRashi: number
): KaalSarpAnalysis {
  if (!planets['rahu'] || !planets['ketu']) {
    return { hasKaalSarp: false, type: 'None', category: 'None', description: 'राहु/केतु अनुपलब्ध', remedy: '' };
  }

  const rahuLon = planets['rahu'].nirayana;
  const ketuLon = planets['ketu'].nirayana;
  const rahuHouse = ((planets['rahu'].rashi - lagnaRashi + 12) % 12) + 1;

  const sevenPlanets = ['sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn'];
  let oneSide = 0;
  let otherSide = 0;

  for (const p of sevenPlanets) {
    if (!planets[p]) continue;
    const lon = planets[p].nirayana;
    let inArc = false;
    if (rahuLon < ketuLon) {
      inArc = lon >= rahuLon && lon <= ketuLon;
    } else {
      inArc = lon >= rahuLon || lon <= ketuLon;
    }
    if (inArc) oneSide++;
    else otherSide++;
  }

  const total = oneSide + otherSide;
  const isFull = oneSide === total || otherSide === total;
  const isPartial = (oneSide === total - 1) || (otherSide === total - 1);

  if (!isFull && !isPartial) {
    return {
      hasKaalSarp: false,
      type: 'None',
      category: 'None',
      description: 'ग्रह राहु-केतु अक्ष के दोनों ओर संतुलित रूप से वितरित हैं। कोई कालसर्प दोष नहीं है।',
      remedy: 'शुभ।',
    };
  }

  const typeName = KAAL_SARP_TYPES[rahuHouse - 1] ?? 'कालसर्प';
  const category = isFull ? 'Udit' : 'Partial';

  return {
    hasKaalSarp: true,
    type: typeName,
    category,
    description: `राहु ${rahuHouse}वें भाव में होने से ${typeName} योग निर्मित हो रहा है (${category === 'Udit' ? 'पूर्ण' : 'आंशिक'})।`,
    remedy: 'महामृत्युंजय जप, नागपंचमी पर रुद्राभिषेक एवं चांदी के नाग-नागिन का दान शुभकारी है।',
  };
}

export function analyzeGeneralDoshas(
  planets: PlanetaryPositionsMap,
  lagnaRashi: number
): GeneralDoshasAnalysis {
  const getH = (p: string) => (planets[p] ? ((planets[p].rashi - lagnaRashi + 12) % 12) + 1 : 0);
  const getR = (p: string) => (planets[p] ? planets[p].rashi : 0);

  // 1. Kemdruma Yoga (No planets in 2nd and 12th from Moon except Sun/Rahu/Ketu)
  let kemdruma = { hasDosha: false, isCancelled: false, note: 'चंद्रमा को अन्य ग्रहों का अनुकूल सहयोग प्राप्त है।' };
  if (planets['moon']) {
    const moonR = planets['moon'].rashi;
    const r2 = (moonR % 12) + 1;
    const r12 = ((moonR + 10) % 12) + 1;
    const midPlanets = ['mars', 'mercury', 'jupiter', 'venus', 'saturn'];
    const pIn2or12 = midPlanets.filter((p) => planets[p] && [r2, r12].includes(planets[p].rashi));
    if (pIn2or12.length === 0) {
      // Check cancellation: Benefics (Jupiter, Venus, Mercury) in Kendra from Lagna or Moon
      const getFromMoon = (p: string) => (planets[p] ? ((planets[p].rashi - moonR + 12) % 12) + 1 : 0);
      const isKendra = (h: number) => [1, 4, 7, 10].includes(h);
      const beneficInKendra = ['jupiter', 'venus', 'mercury'].some(
        (p) => planets[p] && (isKendra(getH(p)) || isKendra(getFromMoon(p)))
      );
      if (beneficInKendra) {
        kemdruma = { hasDosha: true, isCancelled: true, note: 'केमद्रुम योग बना परंतु लग्न अथवा चंद्र केंद्र में शुभ ग्रह होने से इसका पूर्ण परिहार हो गया।' };
      } else {
        kemdruma = { hasDosha: true, isCancelled: false, note: 'चंद्रमा के आगे-पीछे कोई ग्रह न होने से केमद्रुम योग सक्रिय है। मानसिक शांति हेतु शिव आराधना करें।' };
      }
    }
  }

  // 2. Guru Chandal Yoga (Jupiter + Rahu/Ketu)
  const guruChandal = (planets['jupiter'] && planets['rahu'] && getR('jupiter') === getR('rahu'))
    ? { hasDosha: true, note: 'गुरु-राहु की एक ही राशि में युति से चांडाल योग बन रहा है। गुरु मंत्र जप हितकर है।' }
    : { hasDosha: false, note: 'गुरु चांडाल दोष अनुपस्थित है।' };

  // 3. Shrapit Yoga (Saturn + Rahu)
  const shrapit = (planets['saturn'] && planets['rahu'] && getR('saturn') === getR('rahu'))
    ? { hasDosha: true, note: 'शनि और राहु की युति से शापित योग बन रहा है। कर्म फल सुधार व दान आवश्यक है।' }
    : { hasDosha: false, note: 'शापित योग अनुपस्थित है।' };

  // 4. Angarak Yoga (Mars + Rahu/Ketu)
  const angarak = (planets['mars'] && planets['rahu'] && getR('mars') === getR('rahu')) ||
                  (planets['mars'] && planets['ketu'] && getR('mars') === getR('ketu'))
    ? { hasDosha: true, note: 'मंगल और राहु/केतु की युति से अंगारक योग बन रहा है। क्रोध पर नियंत्रण रखें।' }
    : { hasDosha: false, note: 'अंगारक योग अनुपस्थित है।' };

  // 5. Pitra Dosha (Sun + Rahu/Ketu, or 9th house affliction)
  const pitra = (planets['sun'] && planets['rahu'] && getR('sun') === getR('rahu')) || getH('rahu') === 9
    ? { hasDosha: true, note: 'सूर्य अथवा नवम भाव पर राहु के प्रभाव से पितृ दोष के लक्षण हैं। पितृ तर्पण व गायत्री जप करें।' }
    : { hasDosha: false, note: 'पितृ दोष अनुपस्थित है।' };

  return { kemdruma, guruChandal, shrapit, angarak, pitraDosha: pitra };
}
