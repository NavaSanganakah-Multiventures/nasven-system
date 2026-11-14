/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * OTP Send Rate Limiter — per-IP and global caps for the public, unauthenticated
 * POST /public/auth/otp/send route.
 *
 * Why this exists
 * ---------------
 * PublicSiteService already throttles resends to the same address
 * (OTP_RESEND_SECONDS), so one mailbox cannot be hammered. Nothing limited how
 * many *different* addresses a single client could ask us to mail. Rotating
 * addresses turned this endpoint into a mail amplifier: it fills the SMTP queue
 * and gets the sending domain blacklisted, which then breaks password resets
 * and 2FA for real users.
 *
 * Limits
 * ------
 *   3 sends per client IP per 10 minutes
 *   50 sends in total per 10 minutes
 *
 * Every attempt that passes this guard is counted, not just the successful
 * ones. An attacker must be throttled whether or not our SMTP happens to be
 * working, and the per-email cooldown downstream already protects a user who
 * mistypes an address once or twice.
 *
 * What this is NOT
 * ----------------
 *   - Counters live in process memory. A PM2 restart clears them, and if the
 *     API ever runs as more than one instance, each instance counts separately.
 *     A shared store (Redis or Postgres) is the upgrade path when that matters.
 *   - The client IP is only as trustworthy as the proxy in front of us. It is
 *     read through extractClientIp(), which trusts cf-connecting-ip,
 *     x-real-ip and x-forwarded-for. That holds while core-api is bound to
 *     127.0.0.1 and only Caddy can reach it.
 *   - When no proxy header is present, extractClientIp() falls back to
 *     127.0.0.1. Treating that as a real client would put every user in one
 *     bucket, so in that case the per-IP cap is skipped and only the global cap
 *     applies.
 */

import { Context, Next } from 'hono';
import { extractClientIp } from '../../core/security/ip-guard';

const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_IP = 3;
const MAX_GLOBAL = 50;
const SWEEP_EVERY_MS = 60 * 1000;

const LOOPBACK = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);

export interface LimitVerdict {
  allowed: boolean;
  scope?: 'ip' | 'global';
  retryAfterSeconds?: number;
}

/** Drops timestamps that have fallen out of the window. */
function prune(timestamps: number[], now: number): number[] {
  const cutoff = now - WINDOW_MS;
  let keepFrom = 0;
  while (keepFrom < timestamps.length && timestamps[keepFrom] <= cutoff) keepFrom++;
  return keepFrom === 0 ? timestamps : timestamps.slice(keepFrom);
}

function secondsUntilFree(oldestHit: number, now: number): number {
  return Math.max(1, Math.ceil((oldestHit + WINDOW_MS - now) / 1000));
}

export class OtpSendLimiter {
  private static perIp = new Map<string, number[]>();
  private static global: number[] = [];
  private static lastSweep = 0;

  /** True when the caller may proceed. Does not record anything. */
  public static check(ip: string | null, now: number = Date.now()): LimitVerdict {
    const globalHits = prune(this.global, now);
    if (globalHits.length >= MAX_GLOBAL) {
      return { allowed: false, scope: 'global', retryAfterSeconds: secondsUntilFree(globalHits[0], now) };
    }

    if (!ip) return { allowed: true };

    const ipHits = prune(this.perIp.get(ip) ?? [], now);
    if (ipHits.length >= MAX_PER_IP) {
      return { allowed: false, scope: 'ip', retryAfterSeconds: secondsUntilFree(ipHits[0], now) };
    }

    return { allowed: true };
  }

  /** Records one attempt against both the IP and the global window. */
  public static record(ip: string | null, now: number = Date.now()): void {
    this.global = [...prune(this.global, now), now];
    if (ip) this.perIp.set(ip, [...prune(this.perIp.get(ip) ?? [], now), now]);
    this.sweep(now);
  }

  /** Drops expired IP buckets so the map cannot grow without bound. */
  private static sweep(now: number): void {
    if (now - this.lastSweep < SWEEP_EVERY_MS) return;
    this.lastSweep = now;
    for (const [key, hits] of this.perIp) {
      const kept = prune(hits, now);
      if (kept.length === 0) this.perIp.delete(key);
      else this.perIp.set(key, kept);
    }
  }

  /** Test hook only. */
  public static reset(): void {
    this.perIp.clear();
    this.global = [];
    this.lastSweep = 0;
  }
}

/**
 * Guards the OTP send route. Mounted before the controller so a throttled
 * request never reaches the database or the mailer.
 */
export async function otpSendRateLimit(c: Context, next: Next): Promise<void> {
  const rawIp = extractClientIp(c);
  const ip = LOOPBACK.has(rawIp) ? null : rawIp;

  const verdict = OtpSendLimiter.check(ip);
  if (!verdict.allowed) {
    c.header('Retry-After', String(verdict.retryAfterSeconds ?? 60));
    return c.json(
      {
        success: false,
        error: {
          code: 'RATE_LIMITED_IP',
          message:
            'Too many sign-in codes were requested from this connection. Please wait a few minutes and try again.',
        },
      },
      429 as any
    );
  }

  OtpSendLimiter.record(ip);
  await next();
}
