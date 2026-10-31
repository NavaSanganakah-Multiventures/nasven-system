const DEFAULT_SITE_URL = 'https://www.navasanganakah.com';

/**
 * Public origin of the site, used for canonical URLs, Open Graph metadata,
 * the sitemap, and robots.txt. Falls back to the production domain when
 * `APP_URL` is missing or invalid.
 */
function resolveSiteUrl(value: string | undefined): string {
  const candidate = value?.trim();
  if (!candidate) return DEFAULT_SITE_URL;

  try {
    return new URL(candidate).origin;
  } catch {
    return DEFAULT_SITE_URL;
  }
}

export const SITE_URL = resolveSiteUrl(process.env.APP_URL);
