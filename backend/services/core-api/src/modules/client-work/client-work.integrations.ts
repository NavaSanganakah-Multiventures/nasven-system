/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Client-work integrations: internal scraper dispatch (Crawl4AI) and the
 * GitHub OAuth state helpers. Kept out of the DB service so each file stays
 * within Rule 12 and the trust boundary stays obvious: outbound calls to
 * third-party/internal services live here, nowhere else in this module.
 */

import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { db } from '../../core/db/pool';
import { env } from '../../core/config/env';

/** Internal scraper is "configured" only with BOTH base URL and token set. */
export function scraperConfigured(): boolean {
  return Boolean(env.CRAWL4AI_BASE_URL && env.CRAWL4AI_API_TOKEN);
}

/** Reads a response body with a hard byte cap (aborts mid-stream past the cap). */
async function readCappedText(res: Response, maxBytes: number): Promise<string> {
  if (!res.body) return '';
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.length;
    if (total > maxBytes) {
      await reader.cancel().catch(() => undefined);
      throw new Error('Scraper response too large');
    }
    chunks.push(value);
  }
  return new TextDecoder().decode(Buffer.concat(chunks.map((c) => Buffer.from(c))));
}

/** Runs a queued scrape job against the internal Crawl4AI service when configured. */
export async function runScrapeJob(job: Record<string, any>): Promise<void> {
  const base = env.CRAWL4AI_BASE_URL;
  if (!scraperConfigured()) {
    await db.query(
      `UPDATE scrape_jobs SET result_summary = $2 WHERE id = $1`,
      [job.id, JSON.stringify({ configured: false, note: 'Internal scraper not configured on server yet (job queued).' })]
    );
    return;
  }
  await db.query(`UPDATE scrape_jobs SET status = $2 WHERE id = $1`, [job.id, 'running']);
  try {
    const res = await fetch(`${base.replace(/\/+$/, '')}/crawl`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(env.CRAWL4AI_API_TOKEN ? { Authorization: `Bearer ${env.CRAWL4AI_API_TOKEN}` } : {}),
      },
      body: JSON.stringify({ urls: [job.target_url] }),
      signal: AbortSignal.timeout(180_000),
      // Trusted internal peer, but never follow redirects into the void and
      // never buffer an unbounded body (defense in depth).
      redirect: 'error',
    });
    const text = await readCappedText(res, 2_000_000);
    const payload: any = (() => { try { return JSON.parse(text); } catch { return null; } })();
    const first = payload?.results?.[0];
    if (!res.ok || !first?.success) {
      // Sanitized: upstream error text may contain internal URLs/auth hints
      // and must never be persisted or shown on the client portal.
      throw new Error(`Scraper request failed (HTTP ${res.status})`);
    }
    const markdownLen =
      typeof first.markdown === 'string' ? first.markdown.length : (first.markdown?.raw?.length ?? 0);
    const summary = {
      configured: true,
      finalUrl: first.url ?? job.target_url,
      statusCode: first.status_code ?? null,
      markdownChars: markdownLen,
      internalLinks: Array.isArray(first.links?.internal) ? first.links.internal.length : 0,
      externalLinks: Array.isArray(first.links?.external) ? first.links.external.length : 0,
      images: Array.isArray(first.media?.images) ? first.media.images.length : 0,
    };
    await db.query(
      `UPDATE scrape_jobs SET status = $2, result_summary = $3, completed_at = CURRENT_TIMESTAMP WHERE id = $1`,
      [job.id, 'completed', JSON.stringify(summary)]
    );
  } catch (err) {
    const isTimeout = err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError');
    const message = isTimeout ? 'Scraper timed out' : 'Scraper request failed';
    await db.query(
      `UPDATE scrape_jobs SET status = $2, error = $3, completed_at = CURRENT_TIMESTAMP WHERE id = $1`,
      [job.id, 'failed', message]
    );
  }
}

// --- GitHub OAuth state (HMAC, 10-minute validity, one-time jti) ------------
// Keyed by the GitHub OAuth client secret (a dedicated secret, not the JWT
// secret). Each state carries a random jti that the callback consumes only
// after the state is bound to the authenticated user/org, so a different
// signed-in user opening the same connect link cannot burn it. The
// consumed-set is in-process (single-instance VPS topology) and pruned
// lazily. Multi-instance deployments should move this to Redis/DB.

interface GithubStatePayload { orgId: string; projectId: string; userId: string; exp: number; jti: string }

const consumedStates = new Map<string, number>();

function stateKey(): string {
  return env.COWORK_GITHUB_CLIENT_SECRET;
}

function signState(payload: GithubStatePayload): string {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = createHmac('sha256', stateKey()).update(body).digest('hex');
  return `${body}.${sig}`;
}

export function createGithubState(orgId: string, projectId: string, userId: string): string {
  return signState({ orgId, projectId, userId, jti: randomUUID(), exp: Date.now() + 10 * 60_000 });
}

/** Verifies signature + expiry; does NOT consume the jti (see consumeGithubState). */
export function verifyGithubState(state: string): GithubStatePayload | null {
  const [body, sig] = state.split('.');
  if (!body || !sig || !stateKey()) return null;
  const expected = createHmac('sha256', stateKey()).update(body).digest('hex');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as GithubStatePayload;
    if (
      typeof payload?.exp !== 'number' ||
      typeof payload?.orgId !== 'string' ||
      typeof payload?.projectId !== 'string' ||
      typeof payload?.userId !== 'string' ||
      typeof payload?.jti !== 'string'
    ) return null;
    if (payload.exp <= Date.now() || consumedStates.has(payload.jti)) return null;
    return payload;
  } catch {
    return null;
  }
}

/** Upper bound for the in-memory one-time state store (10-minute TTL entries). */
export const MAX_CONSUMED_GITHUB_STATES = 1000;

/**
 * Marks a verified state used. False when it was already consumed (replay) or
 * when the store is full: unexpired jtis are never evicted, because dropping
 * one would silently re-open the replay window this check exists to close.
 */
export function consumeGithubState(payload: GithubStatePayload): boolean {
  if (consumedStates.has(payload.jti)) return false;
  const now = Date.now();
  for (const [jti, exp] of consumedStates) if (exp <= now) consumedStates.delete(jti);
  // Fail closed at the cap: a rejected connect can be retried, a replayed
  // state cannot be un-consumed.
  if (consumedStates.size >= MAX_CONSUMED_GITHUB_STATES) return false;
  consumedStates.set(payload.jti, payload.exp);
  return true;
}

export function githubConfigured(): boolean {
  return Boolean(env.COWORK_GITHUB_CLIENT_ID && env.COWORK_GITHUB_CLIENT_SECRET);
}
