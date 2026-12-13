/**
 * NASVEN VartaLekh newsletter — single opt-in signup (v1) with honeypot +
 * in-process per-IP throttle, and email/token unsubscribe. Only SHA-256
 * hashes of unsubscribe tokens are stored.
 */

import { db } from '../../core/db/pool';
import { CryptoEngine } from '../../core/security/crypto';
import { VartalekhService, type ServiceResult } from './service';
import { sanitizePlainText } from './sanitize';
import { isBasicEmail } from './utils';

const signupHits = new Map<string, number[]>();

function rateLimited(key: string): boolean {
  const now = Date.now();
  const recent = (signupHits.get(key) ?? []).filter((t) => now - t < 60_000);
  if (recent.length >= 5) {
    signupHits.set(key, recent);
    return true;
  }
  recent.push(now);
  signupHits.set(key, recent);
  return false;
}

function normalizeEmail(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const email = value.trim().toLowerCase();
  return isBasicEmail(email) ? email : null;
}

/** Subscribe (idempotent): re-signup refreshes status/token/source. */
export async function signupNewsletter(input: {
  email: unknown;
  source?: unknown;
  ipKey: string;
}): Promise<ServiceResult<{ message: string }>> {
  if (rateLimited(input.ipKey)) {
    return { ok: false, status: 429, message: 'Too many signup attempts. Please try again later.' };
  }
  const email = normalizeEmail(input.email);
  if (!email) return { ok: false, status: 400, message: 'Invalid email address' };
  const source = input.source ? sanitizePlainText(input.source).slice(0, 80) || null : null;
  const tokenHash = CryptoEngine.sha256(CryptoEngine.generateSecureToken(32));
  await db.query(
    `INSERT INTO vartalekh_newsletter_subscribers (email, status, token_hash, source)
     VALUES ($1, 'confirmed', $2, $3)
     ON CONFLICT (email) DO UPDATE SET status = 'confirmed', token_hash = EXCLUDED.token_hash,
       source = EXCLUDED.source, updated_at = CURRENT_TIMESTAMP`,
    [email, tokenHash, source]
  );
  await VartalekhService.logSystem('info', 'vartalekh.newsletter', 'newsletter.signup');
  return { ok: true, data: { message: 'Subscribed successfully.' } };
}

/** Unsubscribe by email; when a token is supplied it must match the stored hash. */
export async function unsubscribeNewsletter(input: {
  email: unknown;
  token?: unknown;
}): Promise<ServiceResult<{ message: string; updated: boolean }>> {
  const email = normalizeEmail(input.email);
  if (!email) return { ok: false, status: 400, message: 'Invalid email address' };
  let res;
  if (typeof input.token === 'string' && input.token) {
    res = await db.query(
      `UPDATE vartalekh_newsletter_subscribers SET status = 'unsubscribed', updated_at = CURRENT_TIMESTAMP
       WHERE email = $1 AND token_hash = $2 RETURNING id`,
      [email, CryptoEngine.sha256(input.token)]
    );
  } else {
    res = await db.query(
      `UPDATE vartalekh_newsletter_subscribers SET status = 'unsubscribed', updated_at = CURRENT_TIMESTAMP
       WHERE email = $1 RETURNING id`,
      [email]
    );
  }
  return { ok: true, data: { message: 'Unsubscribed successfully.', updated: res.rows.length > 0 } };
}
