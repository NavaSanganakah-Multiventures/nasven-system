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

export function parseBirthFromSearch(getParam: (key: string) => string | null): {
  initial?: Partial<BirthInput>;
  name?: string;
} {
  const dob = getParam('dob') || '';
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dob.trim());
  if (!m) return {};
  const tob = getParam('tob') || '10:30';
  const tm = /^(\d{1,2}):(\d{1,2})$/.exec(tob.trim());
  const lat = Number(getParam('lat'));
  const lon = Number(getParam('lon'));
  const tz = Number(getParam('tz'));
  return {
    name: getParam('name') || undefined,
    initial: {
      year: Number(m[1]),
      month: Number(m[2]),
      day: Number(m[3]),
      hour: tm ? Number(tm[1]) : 10,
      minute: tm ? Number(tm[2]) : 30,
      latitude: Number.isFinite(lat) ? lat : 28.6139,
      longitude: Number.isFinite(lon) ? lon : 77.209,
      timezoneOffset: Number.isFinite(tz) ? tz : 5.5,
    },
  };
}
