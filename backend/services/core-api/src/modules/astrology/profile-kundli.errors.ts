import type { Context } from 'hono';
import { logger } from '../../core/observability/logger';

/** Keep database and service failures out of profile/kundli API responses. */
export function handleProfileKundliError(
  c: Context,
  err: unknown,
  code: string,
  fallbackMessage: string,
  allowUserNotFound = false
): Response {
  if (allowUserNotFound && err instanceof Error && err.message === 'User not found') {
    return c.json({ success: false, error: { code, message: 'User not found' } }, 404);
  }
  logger.error('astrology.profile_kundli_failed', {
    code,
    status: 500,
    errorType: err instanceof Error ? err.name : typeof err,
  });
  return c.json({ success: false, error: { code, message: fallbackMessage } }, 500);
}
