// Astrology NASA — Tool service layer.
// Har calculation endpoint ka typed wrapper. UI sirf in functions ko bulata hai.
// भविष्य की अलग गणित सेवा yahin integrate hogi (api-client base badal kar).

import { astroCall, astroFetchRaw, publicCall } from './api-client';
import type {
  ApiEnvelope,
  AstroResult,
  BirthInput,
  DashaResult,
  PanchangResult,
  GocharResult,
  AshtakootResult,
  SynastryResult,
  MuhuratDay,
  RainPrediction,
  NumerologyResult,
  PlanRow,
  SavedKundli,
} from './types';

// ---------------------------------------------------------------------------
// Auth / Account
// ---------------------------------------------------------------------------
export const listPlans = () => astroCall<{ plans: PlanRow[] }>('/plans', {}, 'public');

export const listKundlis = () => astroCall<SavedKundli[]>('/kundli', {}, 'bearer');

export const saveKundli = (payload: {
  name: string;
  dateOfBirth: string;
  timeOfBirth: string;
  latitude: number;
  longitude: number;
  timezone: number;
  chartData: unknown;
}) => astroCall<{ name: string; dateOfBirth: string }>('/kundli', { method: 'POST', body: JSON.stringify(payload) }, 'bearer');

export const deleteKundli = (id: string) =>
  astroCall<{ id: string }>(`/kundli/${encodeURIComponent(id)}`, { method: 'DELETE' }, 'bearer');

// ---------------------------------------------------------------------------
// Calculations (sab authMode 'auto' — API key ya Bearer jo available ho)
// ---------------------------------------------------------------------------
export const calcAstro = (input: BirthInput) =>
  astroCall<AstroResult>('/astro', { method: 'POST', body: JSON.stringify(input) });

export const calcDasha = (input: BirthInput & { targetDate?: string; currentMahadashaOnly?: boolean }, system: 'vimshottari' | 'ashtottari' | 'yogini') => {
  const path = system === 'vimshottari' ? '/dasha' : `/dasha/${system}`;
  return astroCall<DashaResult>(path, { method: 'POST', body: JSON.stringify(input) });
};

export const calcPanchang = (input: BirthInput) =>
  astroCall<PanchangResult>('/panchang', { method: 'POST', body: JSON.stringify(input) });

/**
 * Public panchang — no login, no API key, no guest quota.
 * Used by the simplified panchang form; the server caches the response.
 */
export const calcPublicPanchang = (input: {
  date?: string;
  lat?: number;
  lon?: number;
  tz?: number;
}) => {
  const params = new URLSearchParams();
  if (input.date) params.set('date', input.date);
  if (typeof input.lat === 'number') params.set('lat', String(input.lat));
  if (typeof input.lon === 'number') params.set('lon', String(input.lon));
  if (typeof input.tz === 'number') params.set('tz', String(input.tz));
  const query = params.toString();
  return publicCall<PanchangResult>(`/public/astrology/panchang${query ? `?${query}` : ''}`);
};

export const calcGochar = (input: BirthInput & { targetDate?: string }) =>
  astroCall<GocharResult>('/gochar', { method: 'POST', body: JSON.stringify(input) });

export interface EphemerisBodyRow {
  name: string;
  rightAscension: number;
  declination: number;
  eclipticLongitude: number;
  eclipticLatitude: number;
  distanceAU: number;
  dailySpeedDegrees: number;
  isRetrograde: boolean;
  motionType: string;
}

export const calcEphemeris = (input: BirthInput) =>
  astroCall<Record<string, EphemerisBodyRow>>('/ephemeris', { method: 'POST', body: JSON.stringify(input) });

export const calcAshtakvarga = (input: BirthInput) =>
  astroCall<{
    lagna: string;
    sarvashtakvarga: Record<string, { points: number; interpretation: string }>;
    bhinnaAshtakvarga: Record<string, Record<string, number>>;
  }>('/ashtakvarga', { method: 'POST', body: JSON.stringify(input) });

export const calcShadbala = (input: BirthInput) =>
  astroCall<Record<string, unknown>>('/shadbala', { method: 'POST', body: JSON.stringify(input) });

export const calcBhavachalit = (input: BirthInput) =>
  astroCall<Array<{ house: number; cusp: number; planets: Array<{ name: string; degree: number }> }>>(
    '/bhavachalit',
    { method: 'POST', body: JSON.stringify(input) }
  );

export const calcVarga = (input: BirthInput & { lat?: number; lon?: number; method?: string }) =>
  astroCall<
    Record<
      string,
      {
        vargaName: string;
        vargaNum: number;
        planets: Record<
          string,
          { name: string; rashiNum: number | null; rashiName: string | null; rashiLord?: string | null; longitudeInVarga?: number | null }
        >;
      }
    >
  >('/varga', {
    method: 'POST',
    body: JSON.stringify({
      ...input,
      lat: input.lat ?? input.latitude,
      lon: input.lon ?? input.longitude,
    }),
  });

export const calcTransit = (input: {
  planet: string;
  rashiIndex?: number;
  nakshatraIndex?: number;
  startYear: number;
}, target: 'rashi' | 'nakshatra') =>
  astroCall<{ planet: string; targetName: string; actualLongitude: number; timestampUTC: string; timestampIST: string }>(
    `/transit/${target}`,
    { method: 'POST', body: JSON.stringify(input) }
  );

export const calcSankranti = (input: { year: number; rashiIndex: number }) =>
  astroCall<{ rashiName: string; timestampUTC: string }>('/sankranti', { method: 'POST', body: JSON.stringify(input) });

export const calcMandochch = (input: { dateString: string }) =>
  astroCall<Record<string, { name: string; astronomicalState: string; astrologicalEffect: string }>>(
    '/mandochch',
    { method: 'POST', body: JSON.stringify(input) }
  );

export const calcLalKitab = (input: BirthInput) =>
  astroCall<{ planets: Record<string, { name: string; house: number }> }>(
    '/lalkitab',
    { method: 'POST', body: JSON.stringify(input) }
  );

export const calcNumerology = (input: { year: number; month: number; day: number; name?: string }) =>
  astroCall<NumerologyResult>('/numerology', { method: 'POST', body: JSON.stringify(input) });

export const calcReverse = (input: {
  targetRashis?: Record<string, number>;
  targetNakshatras?: Record<string, number>;
  targetPadas?: Record<string, number>;
  targetDegrees?: Record<string, number>;
  startYear: number;
  endYear: number;
  latitude?: number;
  longitude?: number;
  margin?: number;
}) =>
  astroCall<{ matches?: Array<{ matchedDate: string; accuracy: string }>; totalFound?: number }>(
    '/reverse',
    { method: 'POST', body: JSON.stringify(input) }
  );

export const calcAshtakoot = (input: { boyProfile: MatchProfileInput; girlProfile: MatchProfileInput }) =>
  astroCall<AshtakootResult>('/matchmaking/ashtakoot', { method: 'POST', body: JSON.stringify(input) });

export const calcSynastry = (input: { boyProfile: MatchProfileInput; girlProfile: MatchProfileInput }) =>
  astroCall<SynastryResult>('/matchmaking/synastry', { method: 'POST', body: JSON.stringify(input) });

export interface MatchProfileInput {
  dateIST: string;
  lat: number;
  lon: number;
}

export const calcVivahMuhurat = (input: {
  boyDetails: { rashiNum?: number; name?: string };
  girlDetails: { rashiNum?: number; name?: string };
  startDate: string;
  endDate: string;
  latitude: number;
  longitude: number;
}) => astroCall<MuhuratDay[]>('/muhurat/vivah', { method: 'POST', body: JSON.stringify(input) });

export const calcRain = (input: { dateIST: string; lat: number; lon: number }) =>
  astroCall<RainPrediction>('/weather/rain', { method: 'POST', body: JSON.stringify(input) });

export const calcSaptNadi = (input: { dateIST: string }) =>
  astroCall<{ planets: Array<{ planet: string; nakshatra: string; nadi: string; isLordInOwnNadi: boolean; effect: string }> }>(
    '/weather/saptnadi',
    { method: 'POST', body: JSON.stringify(input) }
  );

export const calcBnnYogas = (input: { dateString: string }) =>
  astroCall<{
    planetaryPositions?: Record<string, string>;
    bhriguYogas: Array<{ planetsInvolved: string; relationship: string; yogaName: string; prediction: string }>;
  }>('/bnn/yogas', { method: 'POST', body: JSON.stringify(input) });

export const calcBnnTiming = (input: { dateString: string; targetAge: number }) =>
  astroCall<{
    targetAge?: number;
    progressedJupiterSign: string;
    impactingPlanets: Array<{ planet: string; relationship?: string; effect: string }>;
    prediction: string;
  }>('/bnn/timing', { method: 'POST', body: JSON.stringify(input) });

export const calcBnnCareerMarriage = (input: { dateString: string; gender: 'male' | 'female' }) =>
  astroCall<{
    career: { karaka?: string; impactingPlanets?: Array<{ planet: string; relationship: string; meaning: string }>; prediction: string };
    marriage: { karaka?: string; impactingPlanets?: Array<{ planet: string; relationship: string; meaning: string }>; prediction: string };
  }>('/bnn/career-marriage', { method: 'POST', body: JSON.stringify(input) });

// ---------------------------------------------------------------------------
// Enhanced Vedic Calculations (Yogas, Doshas, KP, Jaimini, Sade Sati, Choghadiya)
// ---------------------------------------------------------------------------
export const calcYogas = (input: BirthInput) =>
  astroCall<{ totalYogasFound: number; yogas: Array<{ name: string; category: string; description: string; fruits: string; strength: string }> }>(
    '/yogas',
    { method: 'POST', body: JSON.stringify(input) }
  );

export const calcDoshas = (input: BirthInput) =>
  astroCall<{
    manglik: { hasManglik: boolean; severity: string; effectiveConclusion: string; pariharas: string[] };
    kaalSarp: { hasKaalSarp: boolean; type: string; category: string; description: string; remedy: string };
    generalDoshas: { kemdruma: { hasDosha: boolean; isCancelled: boolean; note: string } };
  }>('/doshas', { method: 'POST', body: JSON.stringify(input) });

export const calcComprehensive = (input: BirthInput) =>
  astroCall<{ lagnaRashi: number; yogas: { totalYogasFound: number; yogas: any[] }; doshas: any }>(
    '/kundli/comprehensive',
    { method: 'POST', body: JSON.stringify(input) }
  );

export const calcJaimini = (input: BirthInput) =>
  astroCall<{
    lagnaRashi: number;
    karakas: Array<{ code: string; nameHindi: string; planet: string; significance: string; signName: string; degreeInSign: number }>;
    karakamsha: { signIndex: number; signName: string; navamshaPada: number };
    arudhaPadas: Array<{ house: number; code: string; name: string; signName: string; signLord: string }>;
  }>('/jaimini', { method: 'POST', body: JSON.stringify(input) });

export const calcKp = (input: BirthInput) =>
  astroCall<{
    cusps: Array<{ house: number; cusp: number; kp: { signLord: string; starLord: string; subLord: string; subSubLord: string } }>;
    planets: Record<string, { nirayana: number; kp: { signLord: string; starLord: string; subLord: string } }>;
    rulingPlanets: { ascendantSignLord: string; ascendantStarLord: string; moonSignLord: string; moonStarLord: string; dayLord: string };
  }>('/kp', { method: 'POST', body: JSON.stringify(input) });

export const calcSadeSati = (input: BirthInput & { transitYear?: number }) =>
  astroCall<{
    natalMoonRashi: number;
    natalMoonRashiName: string;
    currentStatus: { isUnderSadeSati: boolean; isUnderDhaiya: boolean; statusText: string; currentPhase: string | null; recommendations: string[] };
    lifecycleCycles: Array<{ cycleNumber: number; cycleName: string; ageSpan: string; phases: Array<{ phaseName: string; signName: string; approxStartYear: number; approxEndYear: number; description: string }> }>;
  }>('/sadesati', { method: 'POST', body: JSON.stringify(input) });

export const calcChoghadiya = (input: { year: number; month: number; day: number; timezoneOffset?: number; latitude?: number; longitude?: number }) =>
  astroCall<{
    date: string;
    sunrise: string;
    sunset: string;
    dayChoghadiya: Array<{ name: string; type: string; ruler: string; isAuspicious: boolean; startTime: string; endTime: string }>;
    nightChoghadiya: Array<{ name: string; type: string; ruler: string; isAuspicious: boolean; startTime: string; endTime: string }>;
  }>('/muhurat/choghadiya', { method: 'POST', body: JSON.stringify(input) });

export const calcAdvancedMuhurta = (input: { year: number; month: number; day: number; timezoneOffset?: number; latitude?: number; longitude?: number }) =>
  astroCall<{
    date: string;
    sunrise: string;
    sunset: string;
    timings: {
      rahuKaal: { start: string; end: string };
      yamaghanta: { start: string; end: string };
      gulikaKaal: { start: string; end: string };
      abhijitMuhurta: { start: string; end: string; isAuspicious: boolean };
      brahmaMuhurta: { start: string; end: string };
    };
    dayChoghadiya: Array<{ name: string; ruler: string; isAuspicious: boolean; startTime: string; endTime: string }>;
    nightChoghadiya?: Array<{ name: string; ruler: string; isAuspicious: boolean; startTime: string; endTime: string }>;
    horas: Array<{ horaNumber: number; ruler: string; rulerHindi: string; isBenefic: boolean; startTime: string; endTime: string }>;
  }>('/muhurat/advanced', { method: 'POST', body: JSON.stringify(input) });

export const calcVarshphal = (input: {
  birthYear: number;
  birthMonth: number;
  birthDay: number;
  birthHour?: number;
  birthMinute?: number;
  targetYear: number;
  latitude?: number;
  longitude?: number;
  timezoneOffset?: number;
}) =>
  astroCall<{
    muntha: { munthaRashiName: string; munthaHouse: number; isFavorable: boolean; prediction: string };
    varsheshwara: { varsheshwara: string; reason: string };
    tajikaYogas: Array<{ name: string; fastPlanet: string; slowPlanet: string; meaning: string; isFavorable: boolean }>;
    sahams: Array<{ nameHindi: string; rashiName: string; significance: string }>;
  }>('/varshphal', { method: 'POST', body: JSON.stringify(input) });

export const calcPrashna = (input: { questionCategory: 'career' | 'marriage' | 'health' | 'wealth' | 'general'; latitude?: number; longitude?: number }) =>
  astroCall<{
    queryCategory: string;
    karyaBhava: string;
    prashnaTimeUTC: string;
    prediction: string;
  }>('/prashna', { method: 'POST', body: JSON.stringify(input) });

// ---------------------------------------------------------------------------
// Deep Astronomical Chart Reports & Async PDF Pipeline
// ---------------------------------------------------------------------------
export const generateDeepReport = (input: BirthInput & { nativeName?: string; place?: string; exportPdf?: boolean }) =>
  astroCall<{
    jobId?: string;
    status?: string;
    statusEndpoint?: string;
    report?: any;
    [key: string]: any;
  }>('/reports/deep', { method: 'POST', body: JSON.stringify(input) });

export const getReportStatus = (jobId: string) =>
  astroCall<{
    jobId: string;
    status: 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED';
    downloadUrl: string | null;
    result: any;
    errorMessage?: string | null;
    createdAt: string;
    updatedAt: string;
  }>(`/reports/${encodeURIComponent(jobId)}`, { method: 'GET' });

// ---------------------------------------------------------------------------
// SVG Kundli (raw response — image/svg+xml)
// ---------------------------------------------------------------------------
export async function fetchChartSvg(
  input: BirthInput & { style?: 'north' | 'south'; varga?: string; method?: string }
): Promise<{ ok: boolean; svg: string; status: number }> {
  try {
    const res = await astroFetchRaw('/chart/svg', { method: 'POST', body: JSON.stringify(input) });
    const svg = await res.text();
    return { ok: res.ok, svg, status: res.status };
  } catch {
    return { ok: false, svg: '', status: 0 };
  }
}

export type { ApiEnvelope };
