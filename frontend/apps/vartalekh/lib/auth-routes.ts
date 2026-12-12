/**
 * Which pages genuinely require a session (astrology pattern).
 *
 * Only /dashboard routes turn "session expired" into a login redirect.
 * Public reading pages (home, blog, articles, author) keep rendering for
 * guests; the API client only updates the auth state there.
 */
const PROTECTED_PREFIXES = ['/dashboard'] as const;

export function isProtectedPath(pathname: string): boolean {
  return PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}
