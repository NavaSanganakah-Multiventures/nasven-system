import type { Metadata } from 'next';

const DEFAULT_SITE_URL = 'https://astrology.nasven.com';

export function getSiteUrl(): string {
  const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/$/, '');
  if (!raw) return DEFAULT_SITE_URL;
  try {
    return new URL(raw).toString().replace(/\/$/, '');
  } catch {
    return DEFAULT_SITE_URL;
  }
}

export const DEFAULT_DELHI_COORDS = {
  latitude: 28.6139,
  longitude: 77.209,
  timezoneOffset: 5.5,
} as const;

export function getMetadataBase(): URL {
  return new URL(getSiteUrl());
}

export interface IstDateInfo {
  isoDate: string;
  year: number;
  month: number;
  day: number;
  hindiDate: string;
  weekdayHindi: string;
  midnightUtcIso: string;
}

export function getIstDateInfo(now = new Date()): IstDateInfo {
  const isoDate = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
  const [year, month, day] = isoDate.split('-').map(Number);

  const hindiDate = new Intl.DateTimeFormat('hi-IN', {
    timeZone: 'Asia/Kolkata',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(now);

  const weekdayHindi = new Intl.DateTimeFormat('hi-IN', {
    timeZone: 'Asia/Kolkata',
    weekday: 'long',
  }).format(now);

  const midnightUtcIso = new Date(`${isoDate}T00:00:00+05:30`).toISOString();

  return { isoDate, year, month, day, hindiDate, weekdayHindi, midnightUtcIso };
}

export function buildPageMetadata({
  title,
  description,
  path,
  keywords,
  absoluteTitle = false,
}: {
  title: string;
  description: string;
  path: string;
  keywords?: string[];
  absoluteTitle?: boolean;
}): Metadata {
  const canonical = path.startsWith('/') ? path : `/${path}`;
  return {
    title: absoluteTitle ? { absolute: title } : title,
    description,
    ...(keywords && keywords.length > 0 ? { keywords } : {}),
    alternates: { canonical },
    openGraph: {
      title,
      description,
      url: `${getSiteUrl()}${canonical}`,
      type: 'website',
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
    },
  };
}
