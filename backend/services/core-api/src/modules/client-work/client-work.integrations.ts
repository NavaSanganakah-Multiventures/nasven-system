/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Client-work integrations: internal scraper dispatch (Crawl4AI) and the
 * GitHub OAuth state helpers. Kept out of the DB service so each file stays
 * within Rule 12 and the trust boundary stays obvious: outbound calls to
 * third-party/internal services live here, nowhere else in this module.
 */

import { createHmac, timingSafeEqual } from 'node:crypto';
import { db } from '../../core/db/pool';
import { env } from '../../core/config/env';

/** Runs a queued scrape job against the internal Crawl4AI service when configured. */
export async function runScrapeJob(job: Record<string, any>): Promise<void> {
  const base = env.CRAWL4AI_BASE_URL;
  if (!base) {
    await db.query(
      `UPDATE scrape_jobs SET result_summary = $2 WHERE id = $1`,
      [job.id, JSON.stringify({ configured: false, note: 'Internal scraper not configured on server yet (job queued).' })]
    );
    return;
  }
  await db.query(`UPDATE scrape_jobs SET status = 'running' WHERE id = $1`, [job.id]);
  try {
    const res = await fetch(`${base.replace(/\/+$/, '')}/crawl`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(env.CRAWL4AI_API_TOKEN ? { Authorization: `Bearer ${env.CRAWL4AI_API_TOKEN}` } : {}),
      },
      body: JSON.stringify({ urls: [job.target_url] }),
      signal: AbortSignal.timeout(180_000),
    });
    const payload: any = await res.json().catch(() => null);
    const first = payload?.results?.[0];
    if (!res.ok || !first?.success) {
      throw new Error(`Scraper responded ${res.status}${first?.error_message ? `: ${String(first.error_message).slice(0, 200)}` : ''}`);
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
      `UPDATE scrape_jobs SET status = 'completed', result_summary = $2, completed_at = CURRENT_TIMESTAMP WHERE id = $1`,
      [job.id, JSON.stringify(summary)]
    );
  } catch (err) {
    await db.query(
      `UPDATE scrape_jobs SET status = 'failed', error = $2, completed_at = CURRENT_TIMESTAMP WHERE id = $1`,
      [job.id, (err instanceof Error ? err.message : String(err)).slice(0, 500)]
    );
  }
}

// --- GitHub OAuth state (stateless HMAC, 10-minute validity) ----------------

interface GithubStatePayload { orgId: string; projectId: string; userId: string; exp: number }

function signState(payload: GithubStatePayload): string {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = createHmac('sha256', env.JWT_ACCESS_SECRET).update(body).digest('hex');
  return `${body}.${sig}`;
}

export function createGithubState(orgId: string, projectId: string, userId: string): string {
  return signState({ orgId, projectId, userId, exp: Date.now() + 10 * 60_000 });
}

export function verifyGithubState(state: string): GithubStatePayload | null {
  const [body, sig] = state.split('.');
  if (!body || !sig) return null;
  const expected = createHmac('sha256', env.JWT_ACCESS_SECRET).update(body).digest('hex');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as GithubStatePayload;
    return payload.exp > Date.now() ? payload : null;
  } catch {
    return null;
  }
}

export function githubConfigured(): boolean {
  return Boolean(env.GITHUB_OAUTH_CLIENT_ID && env.GITHUB_OAUTH_CLIENT_SECRET);
}
