/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Shared error & HTTP response helpers for astrology consultations.
 */

import type { Context } from 'hono';
import { logger, sanitizeLogError } from '../../core/observability/logger';

export class ConsultationServiceError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly status: 400 | 402 | 403 | 404 | 409 | 502 | 503
  ) {
    super(message);
  }
}

export function failConsult(
  c: Context,
  status: 400 | 401 | 402 | 403 | 404 | 409 | 429 | 500 | 502 | 503,
  code: string,
  message: string
) {
  return c.json({ success: false, error: { code, message } }, status);
}

export function handleConsultError(c: Context, err: unknown, fallbackCode: string) {
  if (err instanceof ConsultationServiceError) {
    return failConsult(c, err.status, err.code, err.message);
  }
  const message = (err as Error)?.message || 'Consultation operation failed.';
  const isRzpMissing = message === 'Razorpay is not configured';
  if (!isRzpMissing) {
    logger.error('astrology.consultation_operation_failed', {
      code: fallbackCode,
      error: sanitizeLogError(err),
    });
  }
  return failConsult(
    c,
    isRzpMissing ? 503 : 500,
    isRzpMissing ? 'RAZORPAY_NOT_CONFIGURED' : fallbackCode,
    isRzpMissing ? 'Razorpay is not configured' : 'Consultation operation failed. Please try again.'
  );
}
