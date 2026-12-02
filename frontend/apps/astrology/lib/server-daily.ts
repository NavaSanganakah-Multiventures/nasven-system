import { getAstroApiBaseUrl } from '@/lib/api-client';
import { getIstDateInfo } from '@/lib/seo';
import type { ApiEnvelope, PanchangResult } from '@/lib/types';

const DELHI_COORDS = {
  latitude: 28.6139,
  longitude: 77.209,
  timezoneOffset: 5.5,
};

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
      signal: AbortSignal.timeout(2500),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as ApiEnvelope<T>;
    return json.success && json.data ? json.data : null;
  } catch {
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
    ...DELHI_COORDS,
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
