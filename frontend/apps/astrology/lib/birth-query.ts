import type { BirthInput, SavedKundli } from './types';

export function buildBirthQuery(k: Pick<SavedKundli, 'name' | 'date_of_birth' | 'time_of_birth' | 'latitude' | 'longitude' | 'timezone'>): string {
  const qs = new URLSearchParams({
    name: k.name || '',
    dob: k.date_of_birth || '',
    tob: k.time_of_birth || '',
    lat: String(k.latitude ?? 28.6139),
    lon: String(k.longitude ?? 77.209),
    tz: String(k.timezone ?? 5.5),
  });
  return qs.toString();
}

export function parseOptionalNumber(raw: string | null, min?: number, max?: number): number | undefined {
  if (raw === null || raw.trim() === '') return undefined;
  const n = Number(raw);
  if (!Number.isFinite(n)) return undefined;
  if (min !== undefined && n < min) return undefined;
  if (max !== undefined && n > max) return undefined;
  return n;
}

export function parseBirthFromSearch(getParam: (key: string) => string | null): {
  initial?: Partial<BirthInput>;
  name?: string;
} {
  const dob = getParam('dob') || '';
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dob.trim());
  if (!m) return {};
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (year < 1 || month < 1 || month > 12 || day < 1 || day > 31) return {};
  const probe = new Date(Date.UTC(year, month - 1, day));
  if (probe.getUTCFullYear() !== year || probe.getUTCMonth() !== month - 1 || probe.getUTCDate() !== day) {
    return {};
  }

  const rawTob = getParam('tob');
  let hour = 10;
  let minute = 30;
  if (rawTob !== null && rawTob.trim() !== '') {
    const tm = /^(\d{1,2}):(\d{1,2})$/.exec(rawTob.trim());
    if (!tm) return {};
    hour = Number(tm[1]);
    minute = Number(tm[2]);
    if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return {};
  }

  return {
    name: getParam('name') || undefined,
    initial: {
      year,
      month,
      day,
      hour,
      minute,
      latitude: parseOptionalNumber(getParam('lat'), -90, 90) ?? 28.6139,
      longitude: parseOptionalNumber(getParam('lon'), -180, 180) ?? 77.209,
      timezoneOffset: parseOptionalNumber(getParam('tz'), -12, 14) ?? 5.5,
    },
  };
}
