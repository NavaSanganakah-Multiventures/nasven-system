/**
 * Where this app may send a user after login.
 *
 * Every redirect target arrives in a query string, so it is attacker-controlled:
 * `?return_to=https://evil.example/` would turn the real NASVEN login page into a
 * convincing phish — the user logs in honestly and lands elsewhere. Hence an
 * allowlist of hosts, never a blocklist. The suffix test includes the leading dot,
 * or `evil-nasven.com` would pass.
 */

const ALLOWED_ROOTS = ['nasven.com', 'navasanganakah.com', 'vartalekh.in'] as const;

function isLoopbackHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  return host === 'localhost' || host === '127.0.0.1' || host === '::1';
}

export function isAllowedHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return ALLOWED_ROOTS.some(
    (root) => host === root || host.endsWith(`.${root}`),
  );
}

/**
 * Returns a safe absolute URL to send the user to, or null when the input is
 * missing, malformed, or points outside our own domains.
 *
 * Loopback hosts are allowed over plain http as well: local development runs the
 * account app and every product on different ports of `localhost`, and cookies
 * ignore ports, so the SSO handoff is real there. Without this the return path
 * was silently dropped and a local login always stranded the user on the
 * account screen. Nothing else gets the http exception.
 */
export function safeReturnTo(raw: string | null | undefined): string | null {
  if (!raw) return null;

  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }

  // Embedded credentials are never a legitimate return target.
  if (url.username || url.password) return null;

  const loopback = isLoopbackHost(url.hostname);
  if (url.protocol !== 'https:' && !(loopback && url.protocol === 'http:')) {
    return null;
  }
  if (!loopback && !isAllowedHost(url.hostname)) return null;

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
