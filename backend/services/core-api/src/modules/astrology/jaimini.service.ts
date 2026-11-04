/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Jaimini Astrology Service
 * Computes 7 Chara Karakas, Karakamsha Lagna & Arudha Padas (AL, UL, A1-A12).
 * Rule 12 compliant: Sub-250 lines modular service.
 */

import { getPlanetaryPositions } from './engine/astro-logic';
import { localToUTC } from './engine/astro-engine-core';
import {
  calculateCharaKarakas,
  calculateArudhaPadas,
  calculateKarakamsha,
  CharaKaraka,
  ArudhaResult,
} from './engine/jaimini-logic';
import { PlanetaryPositionsMap } from './engine/yogas-logic';

export interface JaiminiInput {
  year: number;
  month: number;
  day: number;
  hour?: number;
  minute?: number;
  timezoneOffset?: number;
  latitude?: number;
  longitude?: number;
}

export interface JaiminiResponse {
  lagnaRashi: number;
  karakas: CharaKaraka[];
  karakamsha: { signIndex: number; signName: string; navamshaPada: number };
  arudhaPadas: ArudhaResult[];
}

export function calculateJaiminiService(input: JaiminiInput): JaiminiResponse {
  const {
    year, month, day,
    hour = 12, minute = 0, timezoneOffset = 0,
    latitude = 0, longitude = 0,
  } = input;

  const dateObj = localToUTC(year, month, day, hour, minute, timezoneOffset);
  const positions = getPlanetaryPositions(dateObj, latitude, longitude);
  const lagnaRashi = positions['lagna']?.rashi ?? 1;

  const map: PlanetaryPositionsMap = {};
  for (const [k, v] of Object.entries(positions)) {
    // Only process real lowercase planet entries; avoid zeroed capitalized aliases
    if (k === k.toLowerCase() && v && v.nirayana !== undefined) {
      map[k] = {
        rashi: v.rashi,
        nirayana: v.nirayana,
        name: v.name,
      };
    }
  }

  const karakas = calculateCharaKarakas(map);
  const ak = karakas.length > 0 ? karakas[0] : undefined;
  const karakamsha = ak
    ? calculateKarakamsha(ak)
    : { signIndex: 0, signName: 'मेष (Aries)', navamshaPada: 1 };
  const arudhaPadas = calculateArudhaPadas(lagnaRashi, map);

  return {
    lagnaRashi,
    karakas,
    karakamsha,
    arudhaPadas,
  };
}
