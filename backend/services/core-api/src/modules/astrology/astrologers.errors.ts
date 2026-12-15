/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrologer Marketplace — shared error & HTTP response helpers.
 */

import type { Context } from 'hono';
import { logger, sanitizeLogError } from '../../core/observability/logger';

export type AstrologerErrorStatus = 400 | 401 | 403 | 404 | 409;

export class AstrologerServiceError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly status: AstrologerErrorStatus
  ) {
    super(message);
  }
}

export function failAstrologer(
  c: Context,
  status: 400 | 401 | 403 | 404 | 409 | 500,
  code: string,
  message: string
) {
  return c.json({ success: false, error: { code, message } }, status);
}

export function handleAstrologerError(c: Context, err: unknown, fallbackCode: string) {
  if (err instanceof AstrologerServiceError) {
    return failAstrologer(c, err.status, err.code, err.message);
  }
  const pgCode = (err as { code?: string })?.code;
  if (pgCode === '23505') {
    return failAstrologer(c, 409, 'SLOT_UNAVAILABLE', 'यह समय-स्लॉट अभी बुक हो गया है। कृपया दूसरा समय चुनें।');
  }
  logger.error('astrology.astrologer_operation_failed', {
    code: fallbackCode,
    error: sanitizeLogError(err),
  });
  return failAstrologer(c, 500, fallbackCode, 'Astrologer operation failed. Please try again.');
}
