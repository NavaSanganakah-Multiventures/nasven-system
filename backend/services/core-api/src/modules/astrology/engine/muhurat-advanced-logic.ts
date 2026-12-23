/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Advanced Vedic Muhurta & Choghadiya Engine
 * Real-time Day/Night Choghadiya, 24 Planetary Horas, Rahu Kaal, Abhijit & Brahma Muhurta.
 * Rule 12 compliant: Sub-250 lines modular core.
 */

export type ChoghadiyaNature = 'Amrit' | 'Shubh' | 'Labh' | 'Char' | 'Rog' | 'Kaal' | 'Udveg';

export interface ChoghadiyaSlot {
  name: string;
  type: ChoghadiyaNature;
  ruler: string;
  isAuspicious: boolean;
  startTime: string;
  endTime: string;
}

export interface PlanetaryHoraSlot {
  horaNumber: number;
  ruler: string;
  rulerHindi: string;
  isBenefic: boolean;
  startTime: string;
  endTime: string;
}

export interface ShubhAshubhTimings {
  rahuKaal: { start: string; end: string };
  yamaghanta: { start: string; end: string };
  gulikaKaal: { start: string; end: string };
  abhijitMuhurta: { start: string; end: string; isAuspicious: boolean };
  brahmaMuhurta: { start: string; end: string };
}

const CHOGHADIYA_ORDER: ChoghadiyaNature[] = ['Udveg', 'Char', 'Labh', 'Amrit', 'Kaal', 'Shubh', 'Rog'];

const DAY_STARTS: Record<number, number> = {
  0: 0, // Sun: Udveg
  1: 3, // Mon: Amrit
  2: 6, // Tue: Rog
  3: 2, // Wed: Labh
  4: 5, // Thu: Shubh
  5: 1, // Fri: Char
  6: 4, // Sat: Kaal
};

const CHOGHADIYA_INFO: Record<ChoghadiyaNature, { ruler: string; fav: boolean; name: string }> = {
  Amrit: { ruler: 'Moon', fav: true, name: 'अमृत (सर्वोत्तम)' },
  Shubh: { ruler: 'Jupiter', fav: true, name: 'शुभ (उत्तम)' },
  Labh: { ruler: 'Mercury', fav: true, name: 'लाभ (लाभप्रद)' },
  Char: { ruler: 'Venus', fav: true, name: 'चर (गतिशील/यात्रा)' },
  Udveg: { ruler: 'Sun', fav: false, name: 'उद्वेग (अशुभ/तनाव)' },
  Kaal: { ruler: 'Saturn', fav: false, name: 'काल (हानिकारक)' },
  Rog: { ruler: 'Mars', fav: false, name: 'रोग (कष्टकारी)' },
};

export function calculateChoghadiya(
  sunriseMs: number,
  sunsetMs: number,
  nextSunriseMs: number,
  weekday: number
): { dayChoghadiya: ChoghadiyaSlot[]; nightChoghadiya: ChoghadiyaSlot[] } {
  const daySlotDuration = (sunsetMs - sunriseMs) / 8;
  const nightSlotDuration = (nextSunriseMs - sunsetMs) / 8;

  const dayStartIdx = DAY_STARTS[weekday % 7] ?? 0;
  // Night Choghadiya shifts by +5 in CHOGHADIYA_ORDER (Sun: Shubh, Mon: Char, Tue: Kaal, Wed: Udveg, Thu: Amrit, Fri: Rog, Sat: Labh)
  const nightStartIdx = (dayStartIdx + 5) % 7;

  const dayChoghadiya: ChoghadiyaSlot[] = [];
  for (let i = 0; i < 8; i++) {
    const type = CHOGHADIYA_ORDER[(dayStartIdx + i) % 7];
    const info = CHOGHADIYA_INFO[type];
    const s = sunriseMs + i * daySlotDuration;
    const e = s + daySlotDuration;
    dayChoghadiya.push({
      name: info.name,
      type,
      ruler: info.ruler,
      isAuspicious: info.fav,
      startTime: new Date(s).toISOString(),
      endTime: new Date(e).toISOString(),
    });
  }

  const nightChoghadiya: ChoghadiyaSlot[] = [];
  for (let j = 0; j < 8; j++) {
    const type = CHOGHADIYA_ORDER[(nightStartIdx + j) % 7];
    const info = CHOGHADIYA_INFO[type];
    const s = sunsetMs + j * nightSlotDuration;
    const e = s + nightSlotDuration;
    nightChoghadiya.push({
      name: info.name,
      type,
      ruler: info.ruler,
      isAuspicious: info.fav,
      startTime: new Date(s).toISOString(),
      endTime: new Date(e).toISOString(),
    });
  }

  return { dayChoghadiya, nightChoghadiya };
}

const CHALDEAN_ORDER = ['Sun', 'Venus', 'Mercury', 'Moon', 'Saturn', 'Jupiter', 'Mars'];
const CHALDEAN_HINDI = ['सूर्य', 'शुक्र', 'बुध', 'चंद्र', 'शनि', 'गुरु', 'मंगल'];
const BENEFIC_HORAS = ['Jupiter', 'Venus', 'Mercury', 'Moon'];

export function calculateHoras(
  sunriseMs: number,
  sunsetMs: number,
  nextSunriseMs: number,
  weekday: number
): PlanetaryHoraSlot[] {
  const dayHoraDuration = (sunsetMs - sunriseMs) / 12;
  const nightHoraDuration = (nextSunriseMs - sunsetMs) / 12;

  const weekdayLords = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'];
  const firstLord = weekdayLords[weekday % 7];
  const firstIdx = CHALDEAN_ORDER.indexOf(firstLord);

  const horas: PlanetaryHoraSlot[] = [];

  // 12 Day Horas
  for (let i = 0; i < 12; i++) {
    const idx = (firstIdx + i) % 7;
    const ruler = CHALDEAN_ORDER[idx];
    const s = sunriseMs + i * dayHoraDuration;
    const e = s + dayHoraDuration;
    horas.push({
      horaNumber: i + 1,
      ruler,
      rulerHindi: CHALDEAN_HINDI[idx],
      isBenefic: BENEFIC_HORAS.includes(ruler),
      startTime: new Date(s).toISOString(),
      endTime: new Date(e).toISOString(),
    });
  }

  // 12 Night Horas
  for (let j = 0; j < 12; j++) {
    const idx = (firstIdx + 12 + j) % 7;
    const ruler = CHALDEAN_ORDER[idx];
    const s = sunsetMs + j * nightHoraDuration;
    const e = s + nightHoraDuration;
    horas.push({
      horaNumber: 13 + j,
      ruler,
      rulerHindi: CHALDEAN_HINDI[idx],
      isBenefic: BENEFIC_HORAS.includes(ruler),
      startTime: new Date(s).toISOString(),
      endTime: new Date(e).toISOString(),
    });
  }

  return horas;
}

export function calculateShubhAshubhTimings(
  sunriseMs: number,
  sunsetMs: number,
  weekday: number
): ShubhAshubhTimings {
  const dayDuration = sunsetMs - sunriseMs;
  const part = dayDuration / 8;

  // Rahu Kaal daytime part (0-based: 0 to 7)
  const rahuParts = [7, 1, 6, 4, 5, 3, 2]; // Sun=8th, Mon=2nd, Tue=7th, Wed=5th, Thu=6th, Fri=4th, Sat=3rd
  const rPart = rahuParts[weekday % 7];
  const rahuKaal = {
    start: new Date(sunriseMs + rPart * part).toISOString(),
    end: new Date(sunriseMs + (rPart + 1) * part).toISOString(),
  };

  // Yamaghanta
  const yamaParts = [4, 3, 2, 1, 0, 6, 5];
  const yPart = yamaParts[weekday % 7];
  const yamaghanta = {
    start: new Date(sunriseMs + yPart * part).toISOString(),
    end: new Date(sunriseMs + (yPart + 1) * part).toISOString(),
  };

  // Gulika Kaal
  const gulikaParts = [6, 5, 4, 3, 2, 1, 0];
  const gPart = gulikaParts[weekday % 7];
  const gulikaKaal = {
    start: new Date(sunriseMs + gPart * part).toISOString(),
    end: new Date(sunriseMs + (gPart + 1) * part).toISOString(),
  };

  // Abhijit Muhurta (Centered around local noon: 8th muhurta of 15 muhurtas = ~48 mins)
  const noon = sunriseMs + dayDuration / 2;
  const abhijitMuhurta = {
    start: new Date(noon - 24 * 60 * 1000).toISOString(),
    end: new Date(noon + 24 * 60 * 1000).toISOString(),
    isAuspicious: weekday !== 3, // Inauspicious on Wednesday per Muhurta Martanda
  };

  // Brahma Muhurta (96 mins to 48 mins before sunrise)
  const brahmaMuhurta = {
    start: new Date(sunriseMs - 96 * 60 * 1000).toISOString(),
    end: new Date(sunriseMs - 48 * 60 * 1000).toISOString(),
  };

  return { rahuKaal, yamaghanta, gulikaKaal, abhijitMuhurta, brahmaMuhurta };
}
