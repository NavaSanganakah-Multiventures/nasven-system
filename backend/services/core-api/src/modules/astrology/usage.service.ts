/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Usage & Calculation History Logging
 * Fire-and-forget audit logging; failures never break the API response.
 */

import crypto from 'node:crypto';
import { db } from '../../core/db/pool';
import type { AstrologyAuthContext } from './astrology-auth.middleware';

export function currentMonthKey(): string {
  return new Date().toISOString().substring(0, 7);
}

export function logApiUsage(
  authCtx: AstrologyAuthContext,
  endpoint: string,
  requestParams: string,
  ipAddress: string
): void {
  db.query(
    `INSERT INTO astrology_api_usage (user_id, api_key_id, endpoint, source, year_month, request_params, ip_address)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [authCtx.userId, authCtx.apiKeyId, endpoint, authCtx.source, currentMonthKey(), requestParams, ipAddress]
  ).catch((err: unknown) => {
    console.error('[ASTROLOGY-NASA] Failed to log API usage:', err);
  });
}

export function logCalculationHistory(
  endpoint: string,
  requestParams: unknown,
  responseData: unknown,
  ipAddress: string
): void {
  db.query(
    `INSERT INTO astrology_calculation_history (endpoint, request_params, response_data, ip_address)
     VALUES ($1, $2, $3, $4)`,
    [endpoint, JSON.stringify(requestParams), JSON.stringify(responseData), ipAddress]
  ).catch((err: unknown) => {
    console.error('[ASTROLOGY-NASA] Failed to log calculation history:', err);
  });
}

/** API key generation: 'ak_' + 32 random bytes hex (matches reference format). */
export function generateApiKey(): string {
  return 'ak_' + crypto.randomBytes(32).toString('hex');
}

/**
 * SHA-256 hex digest of a key — the only form stored at rest (migration 0064).
 * Lookup hashes the presented value and compares digests via the unique index.
 */
export function hashApiKey(apiKey: string): string {
  // codeql[js/insufficient-password-hash] -- Keys are 256-bit CSPRNG tokens, not human passwords (those use bcrypt); a fast SHA-256 digest is the correct storage form, same as OAuth client secrets (migration 0062).
  return crypto.createHash('sha256').update(apiKey).digest('hex');
}

/** Masked-display suffix ("••••••a1b2") persisted alongside the digest. */
export function apiKeyLast4(apiKey: string): string {
  return apiKey.slice(-4);
}

/**
 * Client IP resolution behind Cloudflare + Caddy.
 * Order matches core/security/ip-guard extractClientIp: cf-connecting-ip
 * (set by Cloudflare itself, not client-spoofable) first, then x-real-ip,
 * then the first X-Forwarded-For hop. Trusting XFF first let any guest
 * rotate a fake header value and evade the anonymous daily limit entirely.
 */
export function resolveIpAddress(c: { req: { header(name: string): string | undefined } }): string {
  return (
    c.req.header('cf-connecting-ip')?.trim() ||
    c.req.header('x-real-ip')?.trim() ||
    c.req.header('x-forwarded-for')?.split(',')[0]?.trim() ||
    'unknown'
  );
}