/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Global per-IP API rate limiter — the WAF-style request throttle that
 * would otherwise be a paid Cloudflare feature.
 *
 * - Fixed-window counter per client IP (extractClientIp trusts only the
 *   Cloudflare/proxy headers of known peers, so spoofing is not trivial).
 * - Health/metrics/well-known and payment-gateway webhooks are exempt:
 *   uptime monitors poll frequently and Razorpay retries deliveries.
 * - The two Cloud Scheduler routes are exempt by exact path. On Cloud Run the
 *   socket peer may be one shared Google front-end address, which would put every
 *   caller in one bucket and let anyone 429 the scheduler. They are not open:
 *   scheduler-abuse-guard.ts bounds pre-auth work (shape screen, per-instance budget for
 *   failed verifications, capped JWKS fetches) and never uses the client IP (UNVERIFIED).
 * - In-memory Map with lazy request-time pruning; no timers, so the same
 *   file runs on the VPS pool and on Workers isolates unchanged (Rule 18).
 */

import type { Context, Next } from 'hono';
import { extractClientIp } from '../core/security/ip-guard';
import { SCHEDULER_PATHS } from './scheduler-abuse-guard';

const WINDOW_MS = 60_000;
const MAX_REQUESTS_PER_WINDOW = 240;
/** Prune stale IPs once the map grows past this size (lazy, request-time). */
const PRUNE_THRESHOLD = 20_000;

const exemptPrefixes = [
  '/health',
  '/live',
  '/metrics',
  '/.well-known/',
  '/api/v1/payments/webhook/',
];

const buckets = new Map<string, { count: number; windowStart: number }>();

function isExempt(path: string): boolean {
  return SCHEDULER_PATHS.has(path) || exemptPrefixes.some((prefix) => path.startsWith(prefix));
}

function pruneStaleBuckets(now: number): void {
  if (buckets.size < PRUNE_THRESHOLD) return;
  for (const [ip, entry] of buckets) {
    if (now - entry.windowStart >= WINDOW_MS) buckets.delete(ip);
  }
}

export async function apiRateLimitMiddleware(c: Context, next: Next) {
  const path = c.req.path;
  if (c.req.method === 'OPTIONS' || isExempt(path)) {
    return next();
  }

  const ip = extractClientIp(c);
  const now = Date.now();
  pruneStaleBuckets(now);

  const entry = buckets.get(ip);
  if (!entry || now - entry.windowStart >= WINDOW_MS) {
    buckets.set(ip, { count: 1, windowStart: now });
    return next();
  }

  entry.count += 1;
  if (entry.count > MAX_REQUESTS_PER_WINDOW) {
    const retryAfterSec = Math.max(1, Math.ceil((entry.windowStart + WINDOW_MS - now) / 1000));
    c.header('Retry-After', String(retryAfterSec));
    return c.json(
      {
        success: false,
        error: {
          code: 'RATE_LIMITED',
          message: 'बहुत अधिक अनुरोध। कृपया एक मिनट बाद पुनः प्रयास करें।',
        },
      },
      429
    );
  }

  return next();
}
