// Astrology NASA — API response types (backend/docs/astrology.md ke mutabik)

export interface ApiErrorBody {
  code: string;
  message: string;
}

export interface ApiEnvelope<T = unknown> {
  success: boolean;
  data?: T;
  message?: string;
  error?: ApiErrorBody;
}

export interface BirthInput {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  timezoneOffset: number;
  latitude: number;
  longitude: number;
  ayanamsa?: 'LAHIRI' | 'RAMAN' | 'KP' | 'YUKTESHWAR' | 'TRUE_CHITRA' | 'SURYA_SIDDHANTA' | 'SAYANA' | string;
  observerType?: 'geocentric' | 'topocentric';
  calculationMode?: 'geocentric' | 'topocentric';
}

export interface AstroBody {
  name: string;
  sayana: number;
  nirayana: number;
  latitude?: number;
  rashi: number;
  rashiName: string;
  nakshatra: number;
  nakshatraName: string;
  nakshatra_swami: string;
  bhav: number;
}

export interface AstroResult {
  julianDay: number;
  ayanamsa: { name: string; value: number; system?: string };
  calculationMode?: 'geocentric' | 'topocentric';
  planets: Record<string, AstroBody>;
}

export interface DashaNode {
  lord: string;
  yogini?: string;
  start: string;
  end: string;
  isActive: boolean;
  sub?: DashaNode[];
}

export interface DashaResult {
  dashaSystem: string;
  birthDate: string;
  moonNirayana: number;
  startingNakshatra: number;
  dashas: DashaNode[];
}

export interface PanchangResult {
  tithi: { index: number; name: string; paksha: string; endTime: string | null };
  nakshatra: { index: number; name: string; percentage: string; endTime: string | null };
  yoga: { index: number; name: string; endTime: string | null };
  karana: { index: number; name: string; endTime: string | null };
  vaar: { index: number; name: string };
  dailyTiming: { sunrise: string | null; sunset: string | null; moonrise: string | null; moonset: string | null };
}

export interface GocharResult {
  natalDate: string;
  transitDate: string;
  natalLagnaRashi: number;
  natalMoonRashi: number;
  gochar: Record<string, {
    name: string;
    transitRashi: number;
    transitRashiName: string;
    transitNakshatraName: string;
    bhavFromLagna: number;
    bhavFromMoon: number;
  }>;
}

export interface KootaResult {
  score: number;
  max: number;
  hasDosha: boolean;
  pariharaApplied: boolean;
  note: string;
}

export interface AshtakootResult {
  boyDetails: { moonSign: string; nakshatra: string; pada: number };
  girlDetails: { moonSign: string; nakshatra: string; pada: number };
  ashtakootScore: Record<string, KootaResult>;
  totalScore: number;
  finalConclusion: string;
}

export interface SynastryResult {
  ashtakootScore: number;
  percentageScore: number;
  specialYogas: string[];
  planetsInSameHouse: Array<{ planet: string; house: number; description: string }>;
  boyDetails: Record<string, unknown>;
  girlDetails: Record<string, unknown>;
}

export interface MuhuratDay {
  date: string;
  score: number;
  color: 'Red' | 'Yellow' | 'Green';
  tithi: string;
  nakshatra: string;
  reasons: string[];
  shubhLagnas: Array<{ lagnaRashi: number; startTime: string; endTime: string }>;
  isRecommended: boolean;
}

export interface RainPrediction {
  location: { lat: number; lon: number };
  dateIST: string;
  rainProbabilityPercentage: number;
  contributingFactors: string[];
}

export interface NumerologyResult {
  radicalNumber: number;
  destinyNumber: number;
  nameNumber: number | null;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  plan: string;
  api_key?: string | null;
}

export interface LoginResult {
  /** Present once the central gateway has issued a session. */
  token?: string;
  user?: AuthUser;
  /**
   * The password step succeeded but the account has 2FA enabled, so the central
   * gateway returned a five-minute challenge instead of a session. The login
   * screen must ask for the emailed OTP and never claim the person is signed in.
   */
  requiresTwoFactor?: boolean;
  twoFactorToken?: string;
}

export interface MeResult {
  user: {
    id: string;
    name: string;
    email: string;
    plan: string;
    is_superadmin?: boolean;
    joined_at: string;
    api_key: string | null;
    api_key_last4: string | null;
    api_key_status: string | null;
  };
  limits: { dashboard: number; api: number };
  usage: { month: string; api_calls: number; dashboard_calls: number };
}

export interface PlanRow {
  name: string;
  dashboard_limit: number;
  api_limit: number;
  price_inr: string;
}

export interface SavedKundli {
  id: string;
  name: string;
  date_of_birth: string;
  time_of_birth: string;
  latitude: number;
  longitude: number;
  timezone: number;
  created_at: string;
}