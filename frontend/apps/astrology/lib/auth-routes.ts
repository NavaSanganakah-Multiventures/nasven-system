/**
 * Which pages genuinely require a session.
 *
 * A dead or stale SSO cookie is normal: the cookie lives on `.nasven.com` for
 * every app, so a visitor can land here with an expired `nasven_access_token`
 * (or a refresh token whose server session was revoked). The API client clears
 * that credential, but it must **not** bounce the visitor to `/login` while
 * they are reading a public page — the homepage, pricing, panchang and every
 * tool all work anonymously.
 *
 * Only the pages listed here turn "session expired" into a login redirect.
 * Everything else keeps rendering and simply switches to the guest state.
 */
const PROTECTED_PREFIXES = ['/dashboard', '/consult/manage'] as const;

export function isProtectedPath(pathname: string): boolean {
  return PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}
