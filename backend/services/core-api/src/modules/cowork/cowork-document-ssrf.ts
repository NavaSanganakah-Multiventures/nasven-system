/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * SSRF guards for Cowork document imports (split out of
 * cowork-document-import.ts for Rule 12): HTTPS only, literal private /
 * link-local / metadata hosts blocked in every IPv4 form (dotted, decimal,
 * hex, octal) and IPv4-mapped IPv6, and hostnames resolved before fetch so
 * a public name pointing at 127.0.0.1 cannot sneak through.
 */

import { CoworkError } from './cowork.types';

function parseIpv4(host: string): number[] | null {
  // WHATWG URL normalises decimal/hex/octal forms ("2130706433", "0x7f.1"),
  // but callers may pass raw strings, so odd forms are handled here too:
  // one 32-bit number, or 1-4 parts where the last fills the remaining bytes.
  const parts = host.split('.');
  if (parts.length > 4 || parts.some((p) => p === '')) return null;
  const nums: number[] = [];
  for (const part of parts) {
    let n: number;
    if (/^0x[0-9a-f]+$/i.test(part)) n = parseInt(part.slice(2), 16);
    else if (/^0[0-7]+$/.test(part)) n = parseInt(part, 8);
    else if (/^\d+$/.test(part)) n = Number(part);
    else return null;
    if (!Number.isInteger(n) || n < 0) return null;
    nums.push(n);
  }
  if (nums.length === 1) {
    if (nums[0] > 0xffffffff) return null;
    return [(nums[0] >>> 24) & 255, (nums[0] >>> 16) & 255, (nums[0] >>> 8) & 255, nums[0] & 255];
  }
  const fills = nums.slice(0, -1);
  if (fills.some((n) => n > 255)) return null;
  const last = nums[nums.length - 1];
  if (last >= Math.pow(256, 5 - nums.length)) return null;
  const out = [...fills];
  for (let shift = (5 - nums.length - 1) * 8; shift >= 0; shift -= 8) {
    out.push((last >>> shift) & 255);
  }
  return out.length === 4 ? out : null;
}

function isPrivateV4(parts: number[]): boolean {
  const [a, b, c] = parts;
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) || // CGNAT 100.64/10
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 198 && (b === 18 || b === 19)) || // benchmarking 198.18/15
    a >= 224 || // multicast/reserved
    (a === 192 && b === 0 && c === 0) ||
    (a === 198 && b === 51 && c === 100) // TEST-NET-2
  );
}

export function isPrivateHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '').replace(/\.+$/, '');
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal')) return true;
  if (host.includes(':')) {
    // IPv4-mapped (::ffff:a.b.c.d or ::ffff:7f00:1) must judge the v4 address.
    const mapped = host.match(/^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/i);
    if (mapped) {
      const hi = parseInt(mapped[1], 16);
      const lo = parseInt(mapped[2], 16);
      return isPrivateV4([(hi >> 8) & 255, hi & 255, (lo >> 8) & 255, lo & 255]);
    }
    const mappedDotted = host.startsWith('::ffff:') ? host.slice(7) : '';
    if (mappedDotted.includes('.')) {
      const v4 = parseIpv4(mappedDotted);
      return v4 ? isPrivateV4(v4) : true;
    }
    return (
      host === '::1' ||
      host === '::' ||
      host.startsWith('fc') ||
      host.startsWith('fd') ||
      host.startsWith('64:ff9b:') || // NAT64 RFC 6052 / RFC 8215
      host.startsWith('100::') || // discard-only prefix RFC 6666
      /^ff[0-9a-f]{2}:/.test(host) || // multicast ff00::/8
      /^fe[89ab]/.test(host) // link-local fe80::/10
    );
  }
  const v4 = parseIpv4(host);
  if (v4) return isPrivateV4(v4);
  // Bare numeric single label ("2130706433") is a 32-bit IPv4 address.
  if (/^\d+$/.test(host)) {
    const n = Number(host);
    if (Number.isInteger(n) && n <= 0xffffffff) return true;
  }
  return false;
}

export function assertPublicHttpsUrl(raw: string): URL {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    throw new CoworkError(400, 'INVALID_INPUT', 'दस्तावेज़ URL अमान्य है');
  }
  if (url.protocol !== 'https:' || url.username || url.password) {
    throw new CoworkError(400, 'INVALID_INPUT', 'दस्तावेज़ URL केवल HTTPS होना चाहिए');
  }
  if (isPrivateHost(url.hostname)) {
    throw new CoworkError(400, 'INVALID_INPUT', 'निजी/लोकल नेटवर्क URL स्वीकार्य नहीं');
  }
  return url;
}

/**
 * Full SSRF check for URLs we are about to fetch: the literal-host check
 * above PLUS resolving the hostname and rejecting any private/link-local
 * answer (a public name pointing at 127.0.0.1 must not pass). Resolution
 * failure is not fatal here (the fetch itself will report unreachable).
 */
export async function assertPublicFetchUrl(raw: string): Promise<URL> {
  const { url } = await resolvePinnedPublicUrl(raw);
  return url;
}

export interface PinnedAddress {
  address: string;
  family: 4 | 6;
}

export async function resolvePinnedPublicUrl(
  raw: string
): Promise<{ url: URL; pinned: PinnedAddress | null }> {
  const url = assertPublicHttpsUrl(raw);
  const host = url.hostname.replace(/^\[|\]$/g, '');
  if (/^\d+\.\d+\.\d+\.\d+$/.test(host) || host.includes(':')) {
    return { url, pinned: null };
  }
  const { lookup } = await import('node:dns/promises');
  let answers: Array<{ address: string; family: number }>;
  try {
    answers = await lookup(host, { all: true });
  } catch {
    throw new CoworkError(502, 'IMPORT_UNREACHABLE', 'URL से संपर्क नहीं हो पाया');
  }
  if (!answers.length || answers.some((a) => isPrivateHost(a.address))) {
    throw new CoworkError(400, 'INVALID_INPUT', 'निजी/लोकल नेटवर्क URL स्वीकार्य नहीं');
  }
  const first = answers[0];
  return { url, pinned: { address: first.address, family: first.family === 6 ? 6 : 4 } };
}

export interface PinnedFetchResult {
  status: number;
  contentType: string;
  body: string;
}

/** HTTPS request pinned to the validated DNS IP (closes TTL-0 DNS rebinding). */
export async function fetchPinnedHttps(
  url: URL,
  pinned: PinnedAddress | null,
  opts: { method?: 'GET' | 'POST'; headers: Record<string, string>; maxBytes: number; timeoutMs: number }
): Promise<PinnedFetchResult> {
  const https = await import('node:https');
  const host = url.hostname.replace(/^\[|\]$/g, '');
  return new Promise<PinnedFetchResult>((resolve, reject) => {
    let settled = false;
    const done = (fn: () => void) => {
      if (settled) return;
      settled = true;
      fn();
    };
    const req = https.request(
      {
        hostname: host,
        port: url.port ? Number(url.port) : 443,
        path: `${url.pathname}${url.search}`,
        method: opts.method ?? 'GET',
        headers: { ...opts.headers, Host: url.host },
        servername: host,
        timeout: opts.timeoutMs,
        ...(pinned
          ? {
              lookup: (_h, options, cb) => {
                if (options && typeof options === 'object' && (options as { all?: boolean }).all) {
                  (cb as (err: null, addrs: Array<{ address: string; family: number }>) => void)(null, [pinned]);
                } else {
                  cb(null, pinned.address, pinned.family);
                }
              },
            }
          : {}),
      },
      (res) => {
        const status = res.statusCode ?? 0;
        if (status >= 300 && status < 400) {
          req.destroy();
          return done(() => reject(new CoworkError(502, 'IMPORT_UNREACHABLE', 'URL redirect स्वीकार्य नहीं')));
        }
        const declared = Number(res.headers['content-length'] ?? 0);
        if (declared > opts.maxBytes) {
          req.destroy();
          return done(() => reject(new CoworkError(400, 'INVALID_INPUT', 'दस्तावेज़ बहुत बड़ा है (अधिकतम 1MB)')));
        }
        const chunks: Buffer[] = [];
        let total = 0;
        res.on('data', (chunk: Buffer) => {
          total += chunk.length;
          if (total > opts.maxBytes) {
            req.destroy();
            return done(() => reject(new CoworkError(400, 'INVALID_INPUT', 'दस्तावेज़ बहुत बड़ा है (अधिकतम 1MB)')));
          }
          chunks.push(chunk);
        });
        res.on('end', () => {
          done(() =>
            resolve({
              status,
              contentType: String(res.headers['content-type'] ?? '').toLowerCase(),
              body: Buffer.concat(chunks, total).toString('utf8'),
            })
          );
        });
        res.on('error', () => done(() => reject(new CoworkError(502, 'IMPORT_UNREACHABLE', 'URL से संपर्क नहीं हो पाया'))));
      }
    );
    req.on('timeout', () => {
      req.destroy();
      done(() => reject(new CoworkError(502, 'IMPORT_UNREACHABLE', 'URL से संपर्क नहीं हो पाया')));
    });
    req.on('error', () => done(() => reject(new CoworkError(502, 'IMPORT_UNREACHABLE', 'URL से संपर्क नहीं हो पाया'))));
    req.end();
  });
}
