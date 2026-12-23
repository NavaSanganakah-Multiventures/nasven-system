/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Vedic Rain Prediction (Megh Garbha / Sapt Nadi)
 * Ported from astrology-api reference: functions/api/weather/rain.js
 */

import * as Astronomy from 'astronomy-engine';
import { Body, Observer } from 'astronomy-engine';
import { parseISTtoUTC, getEclipticOfDate, getLahiriAyanamsa, normalizeAngle } from './astro-engine-core';

export interface RainPrediction {
  location: { lat: number; lon: number };
  dateIST: string;
  rainProbabilityPercentage: number;
  contributingFactors: string[];
}

const NADI_MAPPING = [0, 1, 2, 3, 4, 5, 6, 6, 5, 4, 3, 2, 1, 0, 0, 1, 2, 3, 4, 5, 6, 6, 5, 4, 3, 2, 1, 0];

function get28NakshatraIndex(longitude: number): number {
  // Exact Abhijit span: 276°40'00" to 280°53'20" (Uttara Ashadha pada 4 + 1/15 of Shravana)
  if (longitude >= 276 + 2 / 3 && longitude < 280 + 8 / 9) return 21; // Abhijit
  let standardNakshatra = Math.floor(longitude / (360 / 27));
  if (standardNakshatra >= 21) standardNakshatra += 1;
  return standardNakshatra % 28;
}

function getAstroData(body: Body, dateUTC: Date): {
  longitude: number;
  latitude: number;
  rashi: number;
  nak28Index: number;
  nadiIndex: number;
} {
  const time = new Astronomy.AstroTime(dateUTC);
  const ecl = getEclipticOfDate(body, time, new Observer(0, 0, 0), 'topocentric');

  const ayanamsa = getLahiriAyanamsa(dateUTC);
  const siderealLon = normalizeAngle(ecl.elon - ayanamsa);

  const nak28Index = get28NakshatraIndex(siderealLon);
  return {
    longitude: siderealLon,
    latitude: ecl.elat,
    rashi: Math.floor(siderealLon / 30),
    nak28Index,
    nadiIndex: NADI_MAPPING[nak28Index],
  };
}

function getSiderealAscendant(dateUTC: Date, latitude: number, longitude: number): number {
  const time = new Astronomy.AstroTime(dateUTC);
  let lst = Astronomy.SiderealTime(time) * 15 + longitude;
  if (lst >= 360) lst -= 360;
  if (lst < 0) lst += 360;

  const e = (23.4392911 * Math.PI) / 180;
  const latRad = (latitude * Math.PI) / 180;
  const lstRad = (lst * Math.PI) / 180;

  let ascTropicalDeg =
    (Math.atan2(
      Math.cos(lstRad),
      -Math.sin(lstRad) * Math.cos(e) - Math.tan(latRad) * Math.sin(e)
    ) *
      180) /
    Math.PI;
  if (ascTropicalDeg < 0) ascTropicalDeg += 360;

  return normalizeAngle(ascTropicalDeg - getLahiriAyanamsa(dateUTC));
}

function isJupiterAspecting(jupiterRashi: number, targetRashi: number): boolean {
  const relativeHouse = ((targetRashi - jupiterRashi + 12) % 12) + 1;
  return [1, 5, 7, 9].includes(relativeHouse);
}

function angularDistance(lon1: number, lon2: number): number {
  let diff = Math.abs(lon1 - lon2);
  if (180 < diff) diff = 360 - diff;
  return diff;
}

function isWaterSign(rashi: number): boolean {
  return [3, 7, 11].includes(rashi);
}

export function predictLocalWeather(
  istDateString: string,
  lat: number,
  lon: number
): RainPrediction {
  const [datePart, timePart] = istDateString.split(', ');
  const [day, month, year] = datePart.split('/').map(Number);
  const [time, modifier] = timePart.split(' ');
  let [hours, minutes, seconds] = time.split(':').map(Number);

  if (modifier.toUpperCase() === 'PM' && hours < 12) hours += 12;
  else if (modifier.toUpperCase() === 'AM' && hours === 12) hours = 0;

  const utcDate = parseISTtoUTC(year, month, day, hours, minutes, seconds);

  const planets = {
    sun: getAstroData(Body.Sun, utcDate),
    moon: getAstroData(Body.Moon, utcDate),
    mars: getAstroData(Body.Mars, utcDate),
    jupiter: getAstroData(Body.Jupiter, utcDate),
    venus: getAstroData(Body.Venus, utcDate),
    saturn: getAstroData(Body.Saturn, utcDate),
  };

  const lagnaRashi = Math.floor(getSiderealAscendant(utcDate, lat, lon) / 30);
  const fourthHouseRashi = (lagnaRashi + 3) % 12;

  const pastGarbhaDate = new Date(utcDate.getTime() - 195 * 24 * 60 * 60 * 1000);
  const pastPlanets = {
    sun: getAstroData(Body.Sun, pastGarbhaDate),
    moon: getAstroData(Body.Moon, pastGarbhaDate),
    mars: getAstroData(Body.Mars, pastGarbhaDate),
    jupiter: getAstroData(Body.Jupiter, pastGarbhaDate),
    venus: getAstroData(Body.Venus, pastGarbhaDate),
  };

  let probability = 0;
  const contributingFactors: string[] = [];

  // Rule 1: 195-Day Megh Garbha (Max 25)
  const sunConjunctMoon = angularDistance(pastPlanets.sun.longitude, pastPlanets.moon.longitude) <= 15;
  const marsConjunctMoon = angularDistance(pastPlanets.mars.longitude, pastPlanets.moon.longitude) <= 15;
  const garbhaFavorable =
    isWaterSign(pastPlanets.moon.rashi) ||
    isWaterSign(pastPlanets.venus.rashi) ||
    isJupiterAspecting(pastPlanets.jupiter.rashi, pastPlanets.moon.rashi) ||
    isJupiterAspecting(pastPlanets.jupiter.rashi, pastPlanets.venus.rashi);

  if (!(sunConjunctMoon || marsConjunctMoon) && garbhaFavorable) {
    probability += 25;
    contributingFactors.push(
      'मेघ गर्भ सिद्धान्त: आज से 195 दिन पूर्व जल तत्व के ग्रहों की स्थिति अनुकूल थी, जो आज वर्षा का प्रबल सूचक है।'
    );
  }

  // Rule 2: 4th House Rashi Jalansh (Max 20)
  if ([3, 9, 11].includes(fourthHouseRashi)) {
    probability += 20;
    contributingFactors.push('स्थानीय मौसम भाव: आपके शहर के चतुर्थ भाव में पूर्ण जलीय राशि है।');
  } else if ([1, 8, 10].includes(fourthHouseRashi)) {
    probability += 10;
    contributingFactors.push('स्थानीय मौसम भाव: आपके शहर के चतुर्थ भाव में 50% जलीय राशि है।');
  } else if ([0, 6, 7].includes(fourthHouseRashi)) {
    probability += 5;
    contributingFactors.push('स्थानीय मौसम भाव: आपके शहर के चतुर्थ भाव में 25% जलीय राशि है।');
  } else {
    contributingFactors.push('स्थानीय मौसम भाव: आपके शहर के चतुर्थ भाव में 0% जलीय राशि (शुष्क) है।');
  }

  // Rule 3: Planetary influence on 4th house (Max 15)
  if (planets.moon.rashi === fourthHouseRashi || planets.venus.rashi === fourthHouseRashi) {
    probability += 15;
    contributingFactors.push('ग्रह प्रभाव: मौसम भाव में पूर्ण जलीय ग्रह स्थित हैं।');
  } else if (
    planets.sun.rashi === fourthHouseRashi ||
    planets.mars.rashi === fourthHouseRashi ||
    planets.saturn.rashi === fourthHouseRashi
  ) {
    probability -= 15;
    contributingFactors.push('मौसम भाव में शुष्क ग्रहों के कारण वर्षा में रुकावट या आँधी की सम्भावना है।');
  }

  // Rule 4: Sapt Nadi Chakra (Max 15)
  if ([4, 5, 6].includes(planets.moon.nadiIndex) || [4, 5, 6].includes(planets.venus.nadiIndex)) {
    probability += 15;
    contributingFactors.push('सप्त नाड़ी चक्र: चन्द्रमा/शुक्र जल उत्पादक नाड़ी में गोचर कर रहे हैं।');
  }

  // Rule 5: Planetary ecliptic latitudes / Shar (Max 10)
  if (planets.venus.latitude > 0 || planets.moon.latitude > 0) {
    probability += 10;
    contributingFactors.push('ग्रह अक्षांश (शर): शुक्र या चन्द्रमा का अक्षांश उत्तर दिशा में है, जो वर्षा लाने में सहायक है।');
  }

  // Rule 6: Ardra Pravesh & season (Max 15)
  const isArdra = planets.sun.longitude >= 66.6667 && planets.sun.longitude < 80;
  const isMonsoonSeason = [2, 3, 4].includes(planets.sun.rashi);
  if (isArdra) {
    probability += 15;
    contributingFactors.push('आर्द्रा प्रवेश: सूर्य आर्द्रा नक्षत्र में है जो मानसून सक्रिय होने का सूचक है।');
  } else if (isMonsoonSeason) {
    probability += 10;
    contributingFactors.push('ऋतु चक्र: सूर्य मानसून की राशियों (मिथुन/कर्क/सिंह) में है।');
  }

  if (probability > 100) probability = 100;
  if (probability < 0) probability = 0;

  return {
    location: { lat, lon },
    dateIST: istDateString,
    rainProbabilityPercentage: probability,
    contributingFactors,
  };
}