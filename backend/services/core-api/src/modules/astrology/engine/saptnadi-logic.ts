/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Sapt Nadi Chakra (7-Nadi Weather Mapping)
 * Ported from astrology-api reference: functions/api/weather/saptnadi.js
 */

import * as Astronomy from 'astronomy-engine';
import { Body } from 'astronomy-engine';
import { parseISTtoUTC, getLahiriAyanamsa, normalizeAngle } from './astro-engine-core';

const NAKSHATRAS_28_HINDI = [
  'Ashwini (अश्विनी)', 'Bharani (भरणी)', 'Krittika (कृत्तिका)', 'Rohini (रोहिणी)', 'Mrigashira (मृगशिरा)', 'Ardra (आर्द्रा)',
  'Punarvasu (पुनर्वसु)', 'Pushya (पुष्य)', 'Ashlesha (आश्लेषा)', 'Magha (मघा)', 'Purva Phalguni (पूर्वाफाल्गुनी)', 'Uttara Phalguni (उत्तराफाल्गुनी)',
  'Hasta (हस्त)', 'Chitra (चित्रा)', 'Swati (स्वाति)', 'Vishakha (विशाखा)', 'Anuradha (अनुराधा)', 'Jyeshtha (ज्येष्ठा)',
  'Mula (मूल)', 'Purva Ashadha (पूर्वाषाढ़ा)', 'Uttara Ashadha (उत्तराषाढ़ा)', 'Abhijit (अभिजित)', 'Shravana (श्रवण)', 'Dhanishta (धनिष्ठा)',
  'Shatabhisha (शतभिषा)', 'Purva Bhadrapada (पूर्वाभाद्रपद)', 'Uttara Bhadrapada (उत्तराभाद्रपद)', 'Revati (रेवती)',
];

const NADIS_HINDI = [
  'Chanda (चंड)', 'Vata (वात)', 'Bhairavi (भैरवी)', 'Somya (सौम्या)',
  'Neera (नीर)', 'Jala (जल)', 'Amrita (अमृत)',
];

const NADI_MAPPING = [0, 1, 2, 3, 4, 5, 6, 6, 5, 4, 3, 2, 1, 0, 0, 1, 2, 3, 4, 5, 6, 6, 5, 4, 3, 2, 1, 0];

const NADI_LORDS: Record<number, string> = {
  0: 'saturn', 1: 'sun', 2: 'mars', 3: 'jupiter', 4: 'venus', 5: 'mercury', 6: 'moon',
};

const PLANET_NAMES_HINDI: Record<string, string> = {
  sun: 'Sun (सूर्य)', moon: 'Moon (चन्द्रमा)', mars: 'Mars (मंगल)', mercury: 'Mercury (बुध)', jupiter: 'Jupiter (गुरु)',
  venus: 'Venus (शुक्र)', saturn: 'Saturn (शनि)', rahu: 'Rahu (राहु)', ketu: 'Ketu (केतु)',
};

const BODY_MAP: Record<string, Body> = {
  sun: Body.Sun, moon: Body.Moon, mars: Body.Mars, mercury: Body.Mercury,
  jupiter: Body.Jupiter, venus: Body.Venus, saturn: Body.Saturn,
};

function get28NakshatraIndex(longitude: number): number {
  // Exact Abhijit span: 276°40'00" to 280°53'20" (Uttara Ashadha pada 4 + 1/15 of Shravana)
  if (longitude >= 276 + 2 / 3 && longitude < 280 + 8 / 9) return 21; // Abhijit
  let standardNakshatra = Math.floor(longitude / (360 / 27));
  if (standardNakshatra >= 21) standardNakshatra += 1;
  return standardNakshatra % 28;
}

function getAstroData(
  body: Body | 'rahu' | 'ketu',
  dateUTC: Date,
  isNode: boolean,
  ayanamsa: number
): { longitude: number; nak28Index: number; nadiIndex: number } {
  let tropicalLon: number;
  const time = new Astronomy.AstroTime(dateUTC);

  if (isNode) {
    const T = time.tt / 36525.0;
    let rahuSayana = 125.04452 - 1934.136261 * T + 0.0020708 * T * T + (T * T * T) / 450000;
    rahuSayana = normalizeAngle(rahuSayana);
    tropicalLon = body === 'rahu' ? rahuSayana : (rahuSayana + 180) % 360;
  } else {
    const vec = Astronomy.GeoVector(body as Body, time, true);
    const ecl = Astronomy.Ecliptic(vec);
    tropicalLon = ecl.elon;
  }

  const siderealLon = normalizeAngle(tropicalLon - ayanamsa);
  const nak28Index = get28NakshatraIndex(siderealLon);

  return {
    longitude: parseFloat(siderealLon.toFixed(2)),
    nak28Index,
    nadiIndex: NADI_MAPPING[nak28Index],
  };
}

export interface SaptNadiPlanetRow {
  planet: string;
  longitude: number;
  nakshatra: string;
  nadi: string;
  isLordInOwnNadi: boolean;
  effect: string;
}

export function getCompleteSaptNadi(istDateString: string): {
  dateIST: string;
  planets: SaptNadiPlanetRow[];
} {
  const [datePart, timePart] = istDateString.split(', ');
  const [day, month, year] = datePart.split('/').map(Number);
  const [time, modifier] = timePart.split(' ');
  let [hours, minutes, seconds] = time.split(':').map(Number);

  if (modifier.toUpperCase() === 'PM' && hours < 12) hours += 12;
  else if (modifier.toUpperCase() === 'AM' && hours === 12) hours = 0;

  const utcDate = parseISTtoUTC(year, month, day, hours, minutes, seconds);
  const ayanamsa = getLahiriAyanamsa(utcDate);

  const planetKeys = ['sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn', 'rahu', 'ketu'];
  const planets: SaptNadiPlanetRow[] = [];

  for (const key of planetKeys) {
    const pData =
      key === 'rahu' || key === 'ketu'
        ? getAstroData(key, utcDate, true, ayanamsa)
        : getAstroData(BODY_MAP[key], utcDate, false, ayanamsa);

    const nadiLord = NADI_LORDS[pData.nadiIndex];
    const isLordInOwnNadi = key === nadiLord;

    const nakshatraName = NAKSHATRAS_28_HINDI[pData.nak28Index];
    const nadiName = NADIS_HINDI[pData.nadiIndex];
    const planetName = PLANET_NAMES_HINDI[key];

    let effectText: string;
    if (isLordInOwnNadi) {
      const amplified: Record<string, string> = {
        moon: "अमृत नाड़ी का स्वामी चन्द्रमा अपनी ही नाड़ी में स्थित है। यह 'स्वग्रही' प्रभाव उत्पन्न कर रहा है, जिसके फलस्वरूप अत्यंत भारी वर्षा और जलभराव की प्रबल संभावना है।",
        mercury: "जल नाड़ी का स्वामी बुध अपनी ही नाड़ी में स्थित है। यह 'स्वग्रही' प्रभाव उत्पन्न कर रहा है, जिससे अच्छी और निरंतर वर्षा की संभावना है।",
        venus: "नीर नाड़ी का स्वामी शुक्र अपनी ही नाड़ी में स्थित है। यह 'स्वग्रही' प्रभाव उत्पन्न कर रहा है, जिससे उत्तम वर्षा और सुखद मौसम बनेगा।",
        jupiter: "सौम्या नाड़ी का स्वामी गुरु अपनी ही नाड़ी में स्थित है। यह 'स्वग्रही' प्रभाव उत्पन्न कर रहा है, जो मौसम को अत्यंत सुखद और संतुलित बनाएगा।",
        mars: "भैरवी नाड़ी का स्वामी मंगल अपनी ही नाड़ी में स्थित है। यह 'स्वग्रही' प्रभाव उत्पन्न कर रहा है, जिससे आंधी, तूफान और भीषण गर्मी का प्रकोप रहेगा।",
        sun: "वात नाड़ी का स्वामी सूर्य अपनी ही नाड़ी में स्थित है। यह 'स्वग्रही' प्रभाव उत्पन्न कर रहा है, जिससे तेज गर्म हवाएं (लू) और सूखापन बढ़ेगा।",
        saturn: "चंड नाड़ी का स्वामी शनि अपनी ही नाड़ी में स्थित है। यह 'स्वग्रही' प्रभाव उत्पन्न कर रहा है, जिससे अत्यंत कठोर और विनाशकारी मौसम (सूखा या अतिवृष्टि) की संभावना है।",
      };
      effectText = amplified[key];
    } else if ([4, 5, 6].includes(pData.nadiIndex)) {
      effectText = `${planetName.split(' ')[1]} ${nadiName.split(' ')[0]} नाड़ी में है, जो वर्षा और नमी का अनुकूल प्रभाव देगा।`;
    } else if (pData.nadiIndex === 3) {
      effectText = `${planetName.split(' ')[1]} ${nadiName.split(' ')[0]} नाड़ी में है, जो मौसम को सामान्य और संतुलित रखेगा।`;
    } else {
      effectText = `${planetName.split(' ')[1]} ${nadiName.split(' ')[0]} नाड़ी में है, जो मौसम में सूखापन, गर्मी या तेज़ हवाएं लाएगा।`;
    }

    planets.push({
      planet: planetName,
      longitude: pData.longitude,
      nakshatra: nakshatraName,
      nadi: nadiName,
      isLordInOwnNadi,
      effect: effectText,
    });
  }

  return { dateIST: istDateString, planets };
}