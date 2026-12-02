import { getAstroApiBaseUrl } from '@/lib/api-client';
import { DEFAULT_DELHI_COORDS, getIstDateInfo } from '@/lib/seo';
import type { ApiEnvelope, PanchangResult } from '@/lib/types';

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

async function postServerAstro<T>(path: string, body: Record<string, unknown>): Promise<T | null> {
  try {
    const res = await fetch(`${getAstroApiBaseUrl()}${path}`, {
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

export async function fetchTodayDelhiPanchang(): Promise<PanchangResult | null> {
  const { year, month, day } = getIstDateInfo();
  return postServerAstro<PanchangResult>('/panchang', {
    year,
    month,
    day,
    hour: 6,
    minute: 0,
    ...DEFAULT_DELHI_COORDS,
  });
}

export async function fetchTodayDelhiChoghadiya(): Promise<AdvancedMuhurtaData | null> {
  const { year, month, day } = getIstDateInfo();
  return postServerAstro<AdvancedMuhurtaData>('/muhurat/advanced', {
    year,
    month,
    day,
  });
}
