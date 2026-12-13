/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Pure SSRF / Private-Network URL & Host Guard (Rule 18 portable).
 */

function isPrivateOrReservedIpv4(host: string): boolean {
  if (!/^\d{1,4}(\.\d{1,4}){3}$/.test(host)) return false;
  const segments = host.split('.');
  // Reject leading-zero octal notation (e.g. 0177.0.0.1 or 012.0.0.1) — OS resolvers treat it as octal.
  if (segments.some((s) => s.length > 1 && s.startsWith('0'))) return true;
  const parts = segments.map(Number);
  if (parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) return true;
  const [a, b] = parts;
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 100 && b >= 64 && b <= 127)
  );
}

function isBlockedIpv6Literal(host: string): boolean {
  if (!host.includes(':')) return false;
  if (
    host === '::1' ||
    host === '::' ||
    host.startsWith('::ffff:') ||
    /^0{1,4}(:0{1,4}){6}:0{0,3}[01]$/.test(host) ||
    /^f[cd][0-9a-f]{2}(:|$)/i.test(host) ||
    /^fe[89ab][0-9a-f](:|$)/i.test(host)
  ) {
    return true;
  }
  return false;
}

export function isBlockedInternalHost(rawHost: string): boolean {
  const host = rawHost.trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!host) return true;
  // Block single-integer / hex / octal IPv4 obfuscation (e.g. 2130706433, 0x7f000001).
  if (/^\d+$/.test(host) || /^0x[0-9a-f]+$/i.test(host)) return true;
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host === 'heavy-worker' ||
    host === 'postgres' ||
    host === 'caddy' ||
    host === 'metadata.google.internal' ||
    isBlockedIpv6Literal(host)
  ) {
    return true;
  }
  return isPrivateOrReservedIpv4(host);
}

/**
 * Resolved-IP check (audit 2026-12-13): the literal checks above cannot see
 * DNS rebinding — a public hostname resolving to 127.0.0.1 / 10.x / metadata
 * IPs. Resolves the hostname and rejects if ANY record is private/reserved.
 * Node runtime only; where DNS is unavailable (Workers isolate) it degrades
 * to the literal checks. Call immediately before connecting (small TOCTOU
 * window remains — fetch still follows with redirect:'error' at callers).
 */
export async function assertSafeExternalHostResolved(rawHost: string): Promise<void> {
  const host = rawHost.trim().toLowerCase().replace(/^\[|\]$/g, '').split(':')[0];
  if (isBlockedInternalHost(host)) {
    throw new Error('Outbound requests to loopback, private, or internal hosts are forbidden.');
  }
  try {
    const dns = await import('node:dns/promises');
    const records = await dns.lookup(host, { all: true, verbatim: true });
    for (const record of records) {
      if (isBlockedInternalHost(record.address)) {
        throw new Error('Outbound requests to loopback, private, or internal hosts are forbidden.');
      }
    }
  } catch (err: any) {
    if (err?.message?.includes('forbidden')) throw err;
    // DNS unavailable/NXDOMAIN on this runtime: literal check already applied;
    // the subsequent connect will fail on its own if the host truly has no route.
  }
}

export async function assertSafeExternalUrlResolved(rawUrl: string): Promise<URL> {
  const parsed = assertSafeExternalUrl(rawUrl);
  await assertSafeExternalHostResolved(parsed.hostname);
  return parsed;
}

export function assertSafeExternalUrl(rawUrl: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error('Invalid webhook URL format.');
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('Only HTTP/HTTPS URLs are permitted.');
  }
  if (parsed.username || parsed.password) {
    throw new Error('Embedded credentials are not permitted in outbound URLs.');
  }
  if (isBlockedInternalHost(parsed.hostname)) {
    throw new Error('Outbound requests to loopback, private, or internal hosts are forbidden.');
  }
  return parsed;
}
