/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Varga (Divisional Chart) Logic
 * Ported from astrology-api reference: functions/utils/vargaLogic.js
 */

import { RASHI_NAMES_HINDI } from './constants';
import { normalizeAngle } from './astro-engine-core';

const RASHI_LORDS_HINDI = [
  'मंगल', 'शुक्र', 'बुध', 'चंद्र', 'सूर्य', 'बुध',
  'शुक्र', 'मंगल', 'गुरु', 'शनि', 'शनि', 'गुरु',
];

export interface VargaResult {
  rashiNum: number | null;
  rashiName: string | null;
  rashiLord: string | null;
  longitudeInVarga: number | null;
}

export function calculateVarga(
  longitude: number,
  vargaNum: number,
  method = 'parashari'
): VargaResult {
  if (longitude === undefined || longitude === null || isNaN(longitude)) {
    return { rashiNum: null, rashiName: null, rashiLord: null, longitudeInVarga: null };
  }

  const normalized = normalizeAngle(longitude);
  const signIndex = Math.floor(normalized / 30);
  const degreeInSign = normalized % 30;

  let vargaSignIndex = signIndex;

  switch (vargaNum) {
    case 1:
      vargaSignIndex = signIndex;
      break;
    case 2:
      if (method === 'parashari') {
        const isOddSign = signIndex % 2 === 0;
        vargaSignIndex = degreeInSign <= 15 ? (isOddSign ? 4 : 3) : isOddSign ? 3 : 4;
      }
      break;
    case 3:
      if (method === 'parashari') {
        const decanate = Math.floor(degreeInSign / 10);
        vargaSignIndex = (signIndex + decanate * 4) % 12;
      }
      break;
    case 4:
      vargaSignIndex = (signIndex + Math.floor(degreeInSign / 7.5) * 3) % 12;
      break;
    case 7: {
      const saptamsha = Math.floor(degreeInSign / (30 / 7));
      const isOddForD7 = signIndex % 2 === 0;
      vargaSignIndex = isOddForD7
        ? (signIndex + saptamsha) % 12
        : (signIndex + 6 + saptamsha) % 12;
      break;
    }
    case 9: {
      const navamsha = Math.floor(degreeInSign / (30 / 9));
      const element = signIndex % 4;
      const startSigns = [0, 9, 6, 3];
      vargaSignIndex = (startSigns[element] + navamsha) % 12;
      break;
    }
    case 10: {
      const dashamsha = Math.floor(degreeInSign / 3);
      const isOddForD10 = signIndex % 2 === 0;
      vargaSignIndex = isOddForD10
        ? (signIndex + dashamsha) % 12
        : (signIndex + 8 + dashamsha) % 12;
      break;
    }
    case 12:
      vargaSignIndex = (signIndex + Math.floor(degreeInSign / 2.5)) % 12;
      break;
    case 16: {
      const shodashamsha = Math.floor(degreeInSign / (30 / 16));
      const startSigns = [0, 4, 8];
      vargaSignIndex = (startSigns[signIndex % 3] + shodashamsha) % 12;
      break;
    }
    case 20: {
      const vimshamsha = Math.floor(degreeInSign / 1.5);
      const startSigns = [0, 8, 4];
      vargaSignIndex = (startSigns[signIndex % 3] + vimshamsha) % 12;
      break;
    }
    case 24: {
      const chaturvimshamsha = Math.floor(degreeInSign / 1.25);
      const isOddD24 = signIndex % 2 === 0;
      vargaSignIndex = isOddD24
        ? (4 + chaturvimshamsha) % 12
        : (3 + chaturvimshamsha) % 12;
      break;
    }
    case 27: {
      const bhamsha = Math.floor(degreeInSign / (30 / 27));
      const startSigns = [0, 3, 6, 9];
      vargaSignIndex = (startSigns[signIndex % 4] + bhamsha) % 12;
      break;
    }
    case 30: {
      const trishamshaDeg = degreeInSign;
      const isOddD30 = signIndex % 2 === 0;
      if (isOddD30) {
        if (trishamshaDeg <= 5) vargaSignIndex = 0;
        else if (trishamshaDeg <= 10) vargaSignIndex = 10;
        else if (trishamshaDeg <= 18) vargaSignIndex = 8;
        else if (trishamshaDeg <= 25) vargaSignIndex = 2;
        else vargaSignIndex = 6;
      } else {
        if (trishamshaDeg <= 5) vargaSignIndex = 1;
        else if (trishamshaDeg <= 12) vargaSignIndex = 5;
        else if (trishamshaDeg <= 20) vargaSignIndex = 11;
        else if (trishamshaDeg <= 25) vargaSignIndex = 9;
        else vargaSignIndex = 7;
      }
      break;
    }
    case 40: {
      const khavedamsha = Math.floor(degreeInSign / 0.75);
      const isOddD40 = signIndex % 2 === 0;
      vargaSignIndex = isOddD40 ? khavedamsha % 12 : (6 + khavedamsha) % 12;
      break;
    }
    case 45: {
      const akshavedamsha = Math.floor(degreeInSign / (30 / 45));
      const startSigns = [0, 4, 8];
      vargaSignIndex = (startSigns[signIndex % 3] + akshavedamsha) % 12;
      break;
    }
    case 60:
      vargaSignIndex = (signIndex + Math.floor(degreeInSign / 0.5)) % 12;
      break;
    default:
      vargaSignIndex = signIndex;
  }

  return {
    rashiNum: vargaSignIndex + 1,
    rashiName: RASHI_NAMES_HINDI[vargaSignIndex],
    rashiLord: RASHI_LORDS_HINDI[vargaSignIndex],
    longitudeInVarga: (degreeInSign * vargaNum) % 30,
  };
}

export const VARGA_DIVISIONS = [1, 2, 3, 4, 7, 9, 10, 12, 16, 20, 24, 27, 30, 40, 45, 60];

export const VARGA_NAMES_HINDI: Record<number, string> = {
  1: 'राशि (D1)',
  2: 'होरा (D2)',
  3: 'द्रेष्काण (D3)',
  4: 'चतुर्थांश (D4)',
  7: 'सप्तांश (D7)',
  9: 'नवांश (D9)',
  10: 'दशमांश (D10)',
  12: 'द्वादशांश (D12)',
  16: 'षोडशांश (D16)',
  20: 'विशांश (D20)',
  24: 'चतुर्विशांश (D24)',
  27: 'सप्तविशांश (D27)',
  30: 'त्रिशांश (D30)',
  40: 'खवेदांश (D40)',
  45: 'अक्षवेदांश (D45)',
  60: 'षष्ट्यांश (D60)',
};