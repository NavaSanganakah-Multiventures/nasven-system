import type { Context } from 'hono';
import { db } from '../../core/db/pool';
import { validateUsername } from '../vartalekh/utils';

function unavailable(c: Context) {
  return c.json({ success: false, error: { code: 'USERNAME_UNAVAILABLE', message: 'Username unavailable' } }, 409);
}

function failed(c: Context) {
  return c.json({ success: false, error: { code: 'USERNAME_FAILED', message: 'Username service unavailable' } }, 503);
}

export async function readUsername(c: Context) {
  c.header('Cache-Control', 'private, no-store');
  try {
    const result = await db.query('SELECT username FROM account_usernames WHERE user_id = $1', [c.get('user').userId]);
    return c.json({ success: true, data: { username: result.rows[0]?.username ?? null } });
  } catch { return failed(c); }
}

export async function claimUsername(c: Context) {
  c.header('Cache-Control', 'private, no-store');
  const body = await c.req.json<{ username?: unknown }>().catch(() => null);
  const raw = typeof body?.username === 'string' ? body.username.trim() : '';
  const username = raw.toLowerCase();
  if (!/^[A-Za-z0-9_-]+$/.test(raw) || validateUsername(username)) {
    return c.json({ success: false, error: { code: 'INVALID_USERNAME', message: 'Invalid username' } }, 400);
  }
  try {
    // A retry of the same claim succeeds; a different name cannot replace it.
    const result = await db.query(
      `INSERT INTO account_usernames AS names (user_id, username)
       SELECT id, $2 FROM users WHERE id = $1 AND is_verified
       ON CONFLICT (user_id) DO UPDATE SET username = EXCLUDED.username
       WHERE names.username = EXCLUDED.username RETURNING username`,
      [c.get('user').userId, username]
    );
    if (!result.rows.length) return unavailable(c);
    return c.json({ success: true, data: { username } });
  } catch (err) {
    if ((err as { code?: string })?.code === '23505') return unavailable(c);
    return failed(c);
  }
}
