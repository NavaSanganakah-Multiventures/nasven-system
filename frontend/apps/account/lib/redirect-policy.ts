/**
 * Where this app may send a user after login.
 *
 * Every redirect target arrives in a query string, so it is attacker-controlled:
 * `?return_to=https://evil.example/` would turn the real NASVEN login page into a
 * convincing phish — the user logs in honestly and lands elsewhere. Hence an
 * allowlist of hosts, never a blocklist. The suffix test includes the leading dot,
 * or `evil-nasven.com` would pass.
 */

const ALLOWED_ROOTS = ['nasven.com', 'navasanganakah.com'] as const;

export function isAllowedHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return ALLOWED_ROOTS.some(
    (root) => host === root || host.endsWith(`.${root}`),
  );
}

/**
 * Returns a safe absolute URL to send the user to, or null when the input is
 * missing, malformed, or points outside our own domains.
 */
export function safeReturnTo(raw: string | null | undefined): string | null {
  if (!raw) return null;

  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }

  if (url.protocol !== 'https:') return null;
  if (!isAllowedHost(url.hostname)) return null;

  return url.toString();
}

/**
 * The same rule for the OAuth `redirect_uri`, which must match what is
 * registered for the client. Here we can only check that it is ours; the API
 * compares it with the client record before issuing a code (see
 * backend/docs/oauth.md), which is the authoritative check.
 */
export function safeRedirectUri(raw: string | null | undefined): string | null {
  return safeReturnTo(raw);
}
