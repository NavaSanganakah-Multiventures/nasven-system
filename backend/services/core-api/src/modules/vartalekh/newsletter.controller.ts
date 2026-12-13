/**
 * NASVEN VartaLekh newsletter controller — public signup (honeypot +
 * per-IP throttle in service) and unsubscribe.
 */

import { Context } from 'hono';
import type { ContentfulStatusCode } from 'hono/utils/http-status';
import { signupNewsletter, unsubscribeNewsletter } from './newsletter.service';

const fail = (c: Context, status: number, message: string) =>
  c.json({ error: message }, status as ContentfulStatusCode);

function clientIpKey(c: Context): string {
  return (
    c.req.header('CF-Connecting-IP')?.trim() ||
    (c.req.header('x-forwarded-for') || '').split(',')[0]?.trim() ||
    'unknown'
  );
}

/** POST /newsletter/signup {email, source?, website?} — public. */
export async function newsletterSignup(c: Context) {
  const body = await c.req.json().catch(() => null);
  if (!body) return fail(c, 400, 'Invalid JSON payload');
  // Honeypot: a filled hidden field means a bot — pretend success, store nothing.
  if (typeof body.website === 'string' && body.website.trim() !== '') {
    return c.json({ message: 'Subscribed successfully.' }, 201);
  }
  const result = await signupNewsletter({
    email: body.email,
    source: body.source,
    ipKey: clientIpKey(c),
  });
  if (!result.ok || !result.data) return fail(c, result.status ?? 400, result.message || 'Could not subscribe');
  return c.json(result.data, 201);
}

/** POST /newsletter/unsubscribe {email, token?} — public. */
export async function newsletterUnsubscribe(c: Context) {
  const body = await c.req.json().catch(() => null);
  if (!body) return fail(c, 400, 'Invalid JSON payload');
  const result = await unsubscribeNewsletter({ email: body.email, token: body.token });
  if (!result.ok || !result.data) return fail(c, result.status ?? 400, result.message || 'Could not unsubscribe');
  return c.json(result.data);
}
