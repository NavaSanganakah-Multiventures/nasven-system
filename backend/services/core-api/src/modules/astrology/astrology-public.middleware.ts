/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Public Calculation Guard
 *
 * Guards the anonymous tool surface inside the public astrology namespace
 * (/api/v1/public/astrology/*). It never accepts a Bearer token or API key and
 * never touches a real user's quota; it only applies the anonymous trial limit
 * (50 calculations / 24h / IP) before handing the request to the same
 * controllers as the metered product.
 *
 * Rule 12 compliant: Sub-250 lines.
 */

import { Context, Next } from 'hono';
import { db } from '../../core/db/pool';
import { resolveIpAddress } from './usage.service';
import { GUEST_USER_ID, type AstrologyAuthContext } from './astrology-auth.middleware';

const PUBLIC_DAILY_LIMIT = 50;

export async function astrologyPublicMiddleware(c: Context, next: Next) {
  const ip = resolveIpAddress(c);
  const guestRes = await db
    .query<{ count: string }>(
      `SELECT COUNT(*) AS count FROM astrology_calculation_history
        WHERE ip_address = $1 AND created_at >= NOW() - INTERVAL '24 hours'`,
      [ip]
    )
    .catch(() => ({ rows: [{ count: '0' }] }));
  const count = Number(guestRes.rows[0]?.count || 0);

  if (count >= PUBLIC_DAILY_LIMIT) {
    return c.json(
      {
        success: false,
        error: {
          code: 'GUEST_LIMIT_REACHED',
          message: 'निःशुल्क अतिथि गणना सीमा समाप्त हो गई है। कृपया असीमित गणना हेतु लॉगिन करें।',
        },
      },
      429
    );
  }

  c.set('astrologyAuth', {
    userId: GUEST_USER_ID,
    planType: 'free',
    apiKeyId: null,
    source: 'dashboard',
  } as AstrologyAuthContext);

  await next();
}
