/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Organization clock — every time-based rule follows the tenant's timezone
 *
 * The API process runs in UTC on the VPS, but "raat 9 ke baad message nahi"
 * means 21:00 in the school's timezone. These helpers keep that conversion in
 * one place instead of sprinkling `new Date().getHours()` across the codebase.
 */

const DEFAULT_TIMEZONE = 'Asia/Kolkata';

export const resolveTimezone = (timezone?: string | null): string => {
  const candidate = (timezone || '').trim();
  if (!candidate) return DEFAULT_TIMEZONE;
  try {
    // Throws for an invalid IANA zone, which is exactly what we want.
    new Intl.DateTimeFormat('en-GB', { timeZone: candidate }).format(new Date());
    return candidate;
  } catch {
    return DEFAULT_TIMEZONE;
  }
};

interface ZonedParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  offsetMinutes: number;
}

/** Wall-clock parts of an instant in a given IANA timezone. */
export const zonedParts = (date: Date, timezone?: string | null): ZonedParts => {
  const tz = resolveTimezone(timezone);
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    hour12: false,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    timeZoneName: 'longOffset',
  });

  const parts: Record<string, string> = {};
  for (const part of formatter.formatToParts(date)) {
    if (part.type !== 'literal') parts[part.type] = part.value;
  }

  const offsetRaw = parts.timeZoneName || 'GMT+00:00';
  const match = offsetRaw.match(/GMT([+-])(\d{2}):(\d{2})/);
  const sign = match?.[1] === '-' ? -1 : 1;
  const offsetMinutes = match ? sign * (Number(match[2]) * 60 + Number(match[3])) : 0;

  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    hour: Number(parts.hour) % 24,
    minute: Number(parts.minute),
    offsetMinutes,
  };
};

/** Minutes since local midnight in the organization's timezone. */
export const minutesInTimezone = (date: Date, timezone?: string | null): number => {
  const parts = zonedParts(date, timezone);
  return parts.hour * 60 + parts.minute;
};

/** UTC instant of the organization's local midnight (for "today" queries). */
export const startOfLocalDayUtc = (date: Date, timezone?: string | null): Date => {
  const parts = zonedParts(date, timezone);
  const localMidnightAsUtc = Date.UTC(parts.year, parts.month - 1, parts.day, 0, 0, 0, 0);
  return new Date(localMidnightAsUtc - parts.offsetMinutes * 60 * 1000);
};

/** Local calendar date (YYYY-MM-DD) of an instant in the organization's timezone. */
export const localDateString = (date: Date, timezone?: string | null): string => {
  const parts = zonedParts(date, timezone);
  return `${parts.year}-${String(parts.month).padStart(2, '0')}-${String(parts.day).padStart(2, '0')}`;
};

/**
 * Human date (dd/mm/yyyy) as the organisation sees it. Used for anything that
 * appears in a message body, so the text and the dedupe key never disagree.
 */
export const localDateDisplay = (date: Date, timezone?: string | null): string => {
  const { year, month, day } = zonedParts(date, timezone);
  return `${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}/${year}`;
};
