/**
 * NASVEN VartaLekh shared controller helpers — the {error} failure
 * envelope and the client-IP key used by throttles/beacons. Extracted
 * verbatim from the per-controller copies (identical in every file).
 */

import { Context } from 'hono';
import type { ContentfulStatusCode } from 'hono/utils/http-status';
import { extractClientIp } from '../../core/security/ip-guard';

export const fail = (c: Context, status: number, message: string) =>
  c.json({ error: message }, status as ContentfulStatusCode);

/** Trusted-peer client IP (see ip-guard); unknown peers share one bucket. */
export function clientIpKey(c: Context): string {
  return extractClientIp(c) || 'unknown';
}
