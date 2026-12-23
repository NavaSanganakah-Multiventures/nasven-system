/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Vedic Panchang Service
 * Ported from astrology-api reference: functions/api/panchang.js
 */

import { AstroTime, Observer, Search, SearchRiseSet, Body } from 'astronomy-engine';
import { localToUTC, getAyanamsaFromTime, getEclipticOfDate, normalizeAngle } from './engine/astro-engine-core';

export interface PanchangInput {
  year: number;
  month: number;
  day: number;
  hour?: number;
  minute?: number;
  timezoneOffset?: number;
  latitude?: number;
  longitude?: number;
}

const TITHI_NAMES = [
  'प्रतिपदा', 'द्वितीया', 'तृतीया', 'चतुर्थी', 'पंचमी', 'षष्ठी', 'सप्तमी', 'अष्टमी', 'नवमी', 'दशमी',
  'एकादशी', 'द्वादशी', 'त्रयोदशी', 'चतुर्दशी', 'पूर्णिमा', 'प्रतिपदा', 'द्वितीया', 'तृतीया', 'चतुर्थी',
  'पंचमी', 'षष्ठी', 'सप्तमी', 'अष्टमी', 'नवमी', 'दशमी', 'एकादशी', 'द्वादशी', 'त्रयोदशी', 'चतुर्दशी', 'अमावस्या',
];

const NAKSHATRA_NAMES = [
  'अश्विनी', 'भरणी', 'कृत्तिका', 'रोहिणी', 'मृगशिरा', 'आर्द्रा', 'पुनर्वसु', 'पुष्य', 'आश्लेषा',
  'मघा', 'पूर्वा फाल्गुनी', 'उत्तरा फाल्गुनी', 'हस्त', 'चित्रा', 'स्वाति', 'विशाखा', 'अनुराधा', 'ज्येष्ठा',
  'मूल', 'पूर्वाषाढ़ा', 'उत्तराषाढ़ा', 'श्रवण', 'धनिष्ठा', 'शतभिषा', 'पूर्वा भाद्रपद', 'उत्तरा भाद्रपद', 'रेवती',
];

const YOGA_NAMES = [
  'विष्कुम्भ', 'प्रीति', 'आयुष्मान', 'सौभाग्य', 'शोभन', 'अतिगण्ड', 'सुकर्मा', 'धृति', 'शूल', 'गण्ड',
  'वृद्धि', 'ध्रुव', 'व्याघात', 'हर्षण', 'वज्र', 'सिद्धि', 'व्यतीपात', 'वरीयान', 'परिघ', 'शिव',
  'सिद्ध', 'साध्य', 'शुभ', 'शुक्ल', 'ब्रह्म', 'ऐन्द्र', 'वैधृति',
];

const KARANA_NAMES = ['बव', 'बालव', 'कौलव', 'तैतिल', 'गर', 'वणिज', 'विष्टि', 'शकुनि', 'चतुष्पाद', 'नाग', 'किस्तुघ्न'];

const VAAR_NAMES = ['रविवार', 'सोमवार', 'मंगलवार', 'बुधवार', 'गुरुवार', 'शुक्रवार', 'शनिवार'];

function angleDiff(a: number, b: number): number {
  let diff = a - b;
  while (diff < -180) diff += 360;
  while (diff > 180) diff -= 360;
  return diff;
}

export interface PanchangResult {
  tithi: { index: number; name: string; paksha: string; endTime: string | null };
  nakshatra: { index: number; name: string; percentage: string; endTime: string | null };
  yoga: { index: number; name: string; endTime: string | null };
  karana: { index: number; name: string; endTime: string | null };
  vaar: { index: number; name: string };
  dailyTiming: { sunrise: string | null; sunset: string | null; moonrise: string | null; moonset: string | null };
}

export function calculatePanchang(input: PanchangInput): PanchangResult {
  const {
    year,
    month,
    day,
    timezoneOffset = 0,
    latitude = 0,
    longitude = 0,
  } = input;
  // जब तक एक स्पष्ट समय न दिया जाए, दिवस-स्तरीय पंचांग उदय (सूर्योदय) पर एंकर
  // होता है — शास्त्रीय उदय-तिथि/उदय-नक्षत्र नियम के अनुसार। स्पष्ट समय दिए
    // जाने पर अतीत के व्यवहार के लिए उस समय पर ही गणना होती है।
  const hasExplicitTime = input.hour !== undefined || input.minute !== undefined;
  const hour = input.hour ?? 12;
  const minute = input.minute ?? 0;

  const tzHours = Math.floor(timezoneOffset);
  const tzMinutes = Math.round((timezoneOffset - tzHours) * 60);
  const dateObj = localToUTC(year, month, day, hour, minute, timezoneOffset);
  const time = new AstroTime(dateObj);
  const obs = new Observer(latitude, longitude, 0);

  const getMoon = (t: AstroTime) => {
    const ecl = getEclipticOfDate(Body.Moon, t, obs, 'topocentric');
    return normalizeAngle(ecl.elon - getAyanamsaFromTime(t));
  };
  const getSun = (t: AstroTime) => {
    const ecl = getEclipticOfDate(Body.Sun, t, obs, 'topocentric');
    return normalizeAngle(ecl.elon - getAyanamsaFromTime(t));
  };

  // Rise / Set times for the local day (sunrise is also the panchang anchor)
  const localMidnightDate = new Date(Date.UTC(year, month - 1, day, -tzHours, -tzMinutes, 0));
  const localTime = new AstroTime(localMidnightDate);

  let sunriseTime: AstroTime | null = null;
  let sunrise: string | null = null;
  let sunset: string | null = null;
  let moonrise: string | null = null;
  let moonset: string | null = null;
  try {
    const s = SearchRiseSet(Body.Sun, obs, +1, localTime, 1);
    if (s) {
      sunriseTime = s;
      sunrise = s.date.toISOString();
    }
  } catch {
    // polar regions etc.
  }
  try {
    const s = SearchRiseSet(Body.Sun, obs, -1, localTime, 1);
    if (s) sunset = s.date.toISOString();
  } catch {
    // leave null
  }
  try {
    const s = SearchRiseSet(Body.Moon, obs, +1, localTime, 1);
    if (s) moonrise = s.date.toISOString();
  } catch {
    // leave null
  }
  try {
    const s = SearchRiseSet(Body.Moon, obs, -1, localTime, 1);
    if (s) moonset = s.date.toISOString();
  } catch {
    // leave null
  }

  const anchorTime = hasExplicitTime ? time : (sunriseTime ?? time);
  const sunNirayana = getSun(anchorTime);
  const moonNirayana = getMoon(anchorTime);

  // 1. Tithi
  let diff = moonNirayana - sunNirayana;
  if (diff < 0) diff += 360;
  const tithiIndex = Math.floor(diff / 12) + 1;
  const paksha = tithiIndex <= 15 ? 'शुक्ल पक्ष' : 'कृष्ण पक्ष';

  let tithiEndTime: string | null = null;
  try {
    const targetTithiDiff = tithiIndex * 12;
    const found = Search((t) => {
      let d = getMoon(t) - getSun(t);
      if (d < 0) d += 360;
      return angleDiff(d, targetTithiDiff);
    }, anchorTime, anchorTime.AddDays(1.5));
    if (found) tithiEndTime = found.date.toISOString();
  } catch {
    // End time outside search window — leave null
  }

  // 2. Nakshatra
  const nakshatraDecimal = moonNirayana / (360 / 27);
  const nakshatraIndex = Math.floor(nakshatraDecimal);

  let nakshatraEndTime: string | null = null;
  try {
    const targetNakshatraLon = (nakshatraIndex + 1) * (360 / 27);
    const found = Search((t) => angleDiff(getMoon(t), targetNakshatraLon), anchorTime, anchorTime.AddDays(1.5));
    if (found) nakshatraEndTime = found.date.toISOString();
  } catch {
    // leave null
  }

  // 3. Yoga
  const yogaSum = normalizeAngle(sunNirayana + moonNirayana);
  const yogaIndex = Math.floor(yogaSum / (360 / 27));

  let yogaEndTime: string | null = null;
  try {
    const targetYogaSum = (yogaIndex + 1) * (360 / 27);
    const found = Search(
      (t) => angleDiff(normalizeAngle(getSun(t) + getMoon(t)), targetYogaSum),
      anchorTime,
      anchorTime.AddDays(1.5)
    );
    if (found) yogaEndTime = found.date.toISOString();
  } catch {
    // leave null
  }

  // 4. Karana
  const karanaIndex = Math.floor(diff / 6);
  const kIndexCalc = karanaIndex === 0 ? 10 : karanaIndex >= 57 ? karanaIndex - 50 : (karanaIndex - 1) % 7;

  let karanaEndTime: string | null = null;
  try {
    const targetKaranaDiff = (karanaIndex + 1) * 6;
    const found = Search((t) => {
      let d = getMoon(t) - getSun(t);
      if (d < 0) d += 360;
      return angleDiff(d, targetKaranaDiff);
    }, anchorTime, anchorTime.AddDays(1.0));
    if (found) karanaEndTime = found.date.toISOString();
  } catch {
    // leave null
  }

  // 5. Vaar — Vedic weekday changes at local sunrise (Udaya-Vaar)
  let vaarIndex = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  if (hasExplicitTime && sunriseTime && time.date.getTime() < sunriseTime.date.getTime()) {
    vaarIndex = (vaarIndex + 6) % 7;
  }

  return {
    tithi: { index: tithiIndex, name: TITHI_NAMES[tithiIndex - 1], paksha, endTime: tithiEndTime },
    nakshatra: {
      index: nakshatraIndex + 1,
      name: NAKSHATRA_NAMES[nakshatraIndex],
      percentage: ((nakshatraDecimal - nakshatraIndex) * 100).toFixed(2) + '%',
      endTime: nakshatraEndTime,
    },
    yoga: { index: yogaIndex + 1, name: YOGA_NAMES[yogaIndex], endTime: yogaEndTime },
    karana: { index: kIndexCalc + 1, name: KARANA_NAMES[kIndexCalc] || 'Unknown', endTime: karanaEndTime },
    vaar: { index: vaarIndex, name: VAAR_NAMES[vaarIndex] },
    dailyTiming: { sunrise, sunset, moonrise, moonset },
  };
}