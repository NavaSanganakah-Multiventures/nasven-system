import { getCoreApiBaseUrl, getPublicAstroApiBaseUrl } from '@/lib/api-client';
import { DEFAULT_DELHI_COORDS, getIstDateInfo } from '@/lib/seo';
import type { EphemerisBodyRow } from '@/lib/tools';
import type { ApiEnvelope, PanchangResult, RainPrediction } from '@/lib/types';

export interface ChoghadiyaSlot {
  name: string;
  ruler: string;
  startTime: string;
  endTime: string;
  isAuspicious: boolean;
}

export interface AdvancedMuhurtaData {
  sunrise: string;
  sunset: string;
  timings: {
    abhijitMuhurta: { start: string; end: string };
    rahuKaal: { start: string; end: string };
    brahmaMuhurta: { start: string; end: string };
  };
  dayChoghadiya: ChoghadiyaSlot[];
  nightChoghadiya?: ChoghadiyaSlot[];
}

export type MandochchMap = Record<
  string,
  { name: string; astronomicalState: string; astrologicalEffect: string }
>;

export interface SaptNadiRow {
  planet: string;
  nakshatra: string;
  nadi: string;
  isLordInOwnNadi: boolean;
  effect: string;
}

async function postServerAstro<T>(path: string, body: Record<string, unknown>): Promise<T | null> {
  try {
    const res = await fetch(`${getPublicAstroApiBaseUrl()}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      cache: 'no-store',
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) {
      console.error(`[server-daily] ${path} returned HTTP ${res.status}`);
      return null;
    }
    const json = (await res.json()) as Partial<ApiEnvelope<T>> | null;
    if (!json || typeof json !== 'object' || !json.success || !json.data) {
      console.error(`[server-daily] ${path} returned unexpected envelope`);
      return null;
    }
    return json.data;
  } catch (err) {
    console.error(`[server-daily] ${path} failed:`, err instanceof Error ? err.message : err);
    return null;
  }
}

/**
 * Reads the public, unauthenticated, edge-cached astrology namespace.
 * This is deliberately not the metered `/api/v1/astrology/*` product: it needs
 * no credentials, writes nothing and cannot exhaust a guest quota.
 */
async function getServerPublic<T>(path: string): Promise<T | null> {
  try {
    // Do not let Next cache a transient 404 from a not-yet-deployed API.
    // The public endpoint carries its own CDN Cache-Control, so the edge
    // absorbs repeat traffic even though this fetch is uncached.
    const res = await fetch(`${getCoreApiBaseUrl()}${path}`, {
      headers: { Accept: 'application/json' },
      cache: 'no-store',
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) {
      console.error(`[server-daily] public ${path} returned HTTP ${res.status}`);
      return null;
    }
    const json = (await res.json()) as Partial<ApiEnvelope<T>> | null;
    if (!json || typeof json !== 'object' || !json.success || !json.data) {
      console.error(`[server-daily] public ${path} returned unexpected envelope`);
      return null;
    }
    return json.data;
  } catch (err) {
    console.error(`[server-daily] public ${path} failed:`, err instanceof Error ? err.message : err);
    return null;
  }
}

function publicQuery(isoDate: string, coords = DEFAULT_DELHI_COORDS): string {
  const params = new URLSearchParams({
    date: isoDate,
    lat: String(coords.latitude),
    lon: String(coords.longitude),
    tz: String(coords.timezoneOffset),
  });
  return params.toString();
}

export async function fetchTodayDelhiPanchang(): Promise<PanchangResult | null> {
  const { isoDate } = getIstDateInfo();
  return getServerPublic<PanchangResult>(
    `/public/astrology/panchang?${publicQuery(isoDate)}`
  );
}

export async function fetchTodayDelhiMuhurat(): Promise<AdvancedMuhurtaData | null> {
  const { isoDate } = getIstDateInfo();
  return getServerPublic<AdvancedMuhurtaData>(
    `/public/astrology/muhurat/today?${publicQuery(isoDate)}`
  );
}

export async function fetchTodayDelhiChoghadiya(): Promise<AdvancedMuhurtaData | null> {
  return fetchTodayDelhiMuhurat();
}

export async function fetchTodayDelhiEphemeris(): Promise<{
  ephemeris: Record<string, EphemerisBodyRow> | null;
  mandochch: MandochchMap | null;
}> {
  const { year, month, day, isoDate } = getIstDateInfo();
  const [ephemeris, mandochch] = await Promise.all([
    postServerAstro<Record<string, EphemerisBodyRow>>('/ephemeris', {
      year,
      month,
      day,
      hour: 6,
      minute: 0,
      ...DEFAULT_DELHI_COORDS,
    }),
    postServerAstro<MandochchMap>('/mandochch', { dateString: isoDate }),
  ]);
  return { ephemeris, mandochch };
}

export async function fetchTodayDelhiWeather(): Promise<{
  defaultDateIST: string;
  rain: RainPrediction | null;
  nadi: SaptNadiRow[] | null;
}> {
  const { year, month, day } = getIstDateInfo();
  const defaultDateIST = `${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}/${year}, 12:00:00 PM`;
  const [rain, nadiResp] = await Promise.all([
    postServerAstro<RainPrediction>('/weather/rain', {
      dateIST: defaultDateIST,
      lat: DEFAULT_DELHI_COORDS.latitude,
      lon: DEFAULT_DELHI_COORDS.longitude,
    }),
    postServerAstro<{ planets: SaptNadiRow[] }>('/weather/saptnadi', {
      dateIST: defaultDateIST,
    }),
  ]);
  return {
    defaultDateIST,
    rain,
    nadi: nadiResp?.planets ?? null,
  };
}
