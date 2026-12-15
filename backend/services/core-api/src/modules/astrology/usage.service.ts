/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Usage & Calculation History Logging
 * Fire-and-forget audit logging; failures never break the API response.
 */

import crypto from 'node:crypto';
import type { Context } from 'hono';
import { db } from '../../core/db/pool';
import { logger, sanitizeLogError } from '../../core/observability/logger';
import { CryptoEngine } from '../../core/security/crypto';
import { extractClientIp } from '../../core/security/ip-guard';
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
    logger.error('astrology.api_usage_log_failed', { error: sanitizeLogError(err) });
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
    logger.error('astrology.calculation_history_log_failed', { error: sanitizeLogError(err) });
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
  return CryptoEngine.sha256(apiKey);
}

/** Masked-display suffix ("••••••a1b2") persisted alongside the digest. */
export function apiKeyLast4(apiKey: string): string {
  return apiKey.slice(-4);
}

/**
 * Client IP behind Cloudflare + Caddy.
 * Delegates to ip-guard: forwarded headers are trusted only when the TCP
 * peer is a local/internal proxy. Direct or unknown peers cannot rotate a
 * fake cf-connecting-ip/x-forwarded-for value to evade guest quotas.
 */
export function resolveIpAddress(c: Context): string {
  return extractClientIp(c) || 'unknown';
}