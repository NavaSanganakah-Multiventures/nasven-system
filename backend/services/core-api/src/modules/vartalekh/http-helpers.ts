/**
 * NASVEN VartaLekh shared controller helpers — the {error} failure
 * envelope and the client-IP key used by throttles/beacons. Extracted
 * verbatim from the per-controller copies (identical in every file).
 */

import { Context } from 'hono';
import type { ContentfulStatusCode } from 'hono/utils/http-status';

export const fail = (c: Context, status: number, message: string) =>
  c.json({ error: message }, status as ContentfulStatusCode);

/** Client IP: CF-Connecting-IP, else first X-Forwarded-For hop, else 'unknown'. */
export function clientIpKey(c: Context): string {
  return (
    c.req.header('CF-Connecting-IP')?.trim() ||
    (c.req.header('x-forwarded-for') || '').split(',')[0]?.trim() ||
    'unknown'
  );
}
