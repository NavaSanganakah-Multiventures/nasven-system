import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';

const locales = ['en', 'hi'] as const;
type Locale = (typeof locales)[number];

const DEFAULT_LOCALE: Locale = 'en';
const LOCALE_COOKIE = 'preferred-lang';

export const dynamic = 'force-dynamic';

function isLocale(value: string | undefined | null): value is Locale {
  return !!value && (locales as readonly string[]).includes(value);
}

function preferredLocale(cookieLocale: string | undefined, acceptLanguage: string | null): Locale {
  if (isLocale(cookieLocale)) return cookieLocale;

  if (!acceptLanguage) return DEFAULT_LOCALE;

  const ranked = acceptLanguage
    .split(',')
    .map((part, index) => {
      const [tag, qualityPart] = part.trim().split(';q=');
      const quality = qualityPart ? Number.parseFloat(qualityPart) : 1;
      return {
        tag: tag.toLowerCase(),
        quality: Number.isFinite(quality) ? quality : 0,
        index,
      };
    })
    .sort((a, b) => b.quality - a.quality || a.index - b.index);

  for (const { tag } of ranked) {
    const base = tag.split('-')[0];
    if (isLocale(base)) return base;
  }

  return DEFAULT_LOCALE;
}

/**
 * Server-side locale redirect for the root route. A relative redirect keeps the
 * public host intact behind nginx or any other reverse proxy.
 */
export default async function RootPage(props: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [cookieStore, headerStore, searchParams] = await Promise.all([
    cookies(),
    headers(),
    props.searchParams,
  ]);

  const locale = preferredLocale(
    cookieStore.get(LOCALE_COOKIE)?.value,
    headerStore.get('accept-language'),
  );

  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(searchParams)) {
    if (Array.isArray(value)) {
      value.forEach((item) => query.append(key, item));
    } else if (value !== undefined) {
      query.append(key, value);
    }
  }

  const suffix = query.size > 0 ? `?${query.toString()}` : '';
  redirect(`/${locale}${suffix}`);
}
