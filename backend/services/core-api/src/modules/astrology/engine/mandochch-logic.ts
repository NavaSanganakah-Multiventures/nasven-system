/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Mandochch / Mandneech Planetary State Logic
 * Ported from astrology-api reference: functions/utils/mandochchLogic.js
 */

import { AstroTime, Equator, Observer, Body } from 'astronomy-engine';
import { getEclipticOfDate, parseISTtoUTC } from './astro-engine-core';

const PLANET_BASELINES: Record<string, { avgDist: number; avgSpeed: number }> = {
  Sun: { avgDist: 1.0, avgSpeed: 0.9856 },
  Moon: { avgDist: 0.00257, avgSpeed: 13.176 },
  Mars: { avgDist: 1.524, avgSpeed: 0.524 },
  Mercury: { avgDist: 0.387, avgSpeed: 4.092 },
  Jupiter: { avgDist: 5.204, avgSpeed: 0.083 },
  Venus: { avgDist: 0.723, avgSpeed: 1.602 },
  Saturn: { avgDist: 9.582, avgSpeed: 0.033 },
};

const PLANETS: Array<{ id: string; name: string; body: Body }> = [
  { id: 'Sun', name: 'सूर्य', body: Body.Sun },
  { id: 'Moon', name: 'चंद्र', body: Body.Moon },
  { id: 'Mars', name: 'मंगल', body: Body.Mars },
  { id: 'Mercury', name: 'बुध', body: Body.Mercury },
  { id: 'Jupiter', name: 'गुरु', body: Body.Jupiter },
  { id: 'Venus', name: 'शुक्र', body: Body.Venus },
  { id: 'Saturn', name: 'शनि', body: Body.Saturn },
];

export interface PlanetaryState {
  name: string;
  distanceAU: number;
  speedDegreesPerDay: number;
  latitudeDegrees: number;
  astronomicalState: string;
  astrologicalEffect: string;
}

export function getPlanetary3DStates(istDateString: string): Record<string, PlanetaryState> {
  const utcDate = parseISTtoUTC(
    new Date(istDateString).getFullYear(),
    new Date(istDateString).getMonth() + 1,
    new Date(istDateString).getDate()
  );
  const time = new AstroTime(utcDate);
  const timePrev = new AstroTime(new Date(utcDate.getTime() - 24 * 60 * 60 * 1000));
  const obs = new Observer(0, 0, 0);

  const results: Record<string, PlanetaryState> = {};

  for (const p of PLANETS) {
    const ecl = getEclipticOfDate(p.body, time, obs, 'topocentric');
    const eclPrev = getEclipticOfDate(p.body, timePrev, obs, 'topocentric');

    let speed = ecl.elon - eclPrev.elon;
    if (speed < -180) speed += 360;
    if (speed > 180) speed -= 360;

    const eq = Equator(p.body, time, obs, false, true);
    const distanceAU = Math.sqrt(eq.vec.x * eq.vec.x + eq.vec.y * eq.vec.y + eq.vec.z * eq.vec.z);
    const baseline = PLANET_BASELINES[p.id];

    const distRatio = distanceAU / baseline.avgDist;
    const speedRatio = Math.abs(speed) / baseline.avgSpeed;

    let state = 'सामान्य स्थिति (Normal State)';
    let effect = 'ग्रह की गति और दूरी सामान्य है। इसका प्रभाव संतुलित रहेगा।';

    if (distRatio > 1.05 && speedRatio < 0.95) {
      state = 'मन्दोच्च (Mandochcha / Apogee)';
      effect = `वर्तमान में ${p.name} पृथ्वी से अत्यंत दूर (मन्दोच्च) है और इसकी गति धीमी है। इसका प्रभाव आपके जीवन में बहुत गहरा, स्थायी और लंबे समय तक चलने वाला होगा।`;
    } else if (distRatio < 0.95 && speedRatio > 1.05) {
      state = 'मन्दनीच (Mandaneecha / Perigee)';
      effect = `वर्तमान में ${p.name} पृथ्वी के अत्यंत समीप (मन्दनीच) है और इसकी गति तीव्र है। इसका प्रभाव जीवन में बहुत अचानक, तेज़ और शीघ्र घटित होगा।`;
    }

    results[p.id.toLowerCase()] = {
      name: p.name,
      distanceAU: parseFloat(distanceAU.toFixed(5)),
      speedDegreesPerDay: parseFloat(speed.toFixed(5)),
      latitudeDegrees: parseFloat(ecl.elat.toFixed(5)),
      astronomicalState: state,
      astrologicalEffect: effect,
    };
  }

  return results;
}