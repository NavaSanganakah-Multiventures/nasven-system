/**
 * NASVEN VartaLekh newsletter controller — public signup (honeypot +
 * per-IP throttle in service) and unsubscribe.
 */

import { Context } from 'hono';
import { clientIpKey, fail } from './http-helpers';
import { signupNewsletter, unsubscribeNewsletter } from './newsletter.service';

/** POST /newsletter/signup {email, source?, website?} — public. */
export async function newsletterSignup(c: Context) {
  const body = await c.req.json<Record<string, any>>().catch(() => null);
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
  const body = await c.req.json<Record<string, any>>().catch(() => null);
  if (!body) return fail(c, 400, 'Invalid JSON payload');
  const result = await unsubscribeNewsletter({ email: body.email, token: body.token });
  if (!result.ok || !result.data) return fail(c, result.status ?? 400, result.message || 'Could not unsubscribe');
  return c.json(result.data);
}
