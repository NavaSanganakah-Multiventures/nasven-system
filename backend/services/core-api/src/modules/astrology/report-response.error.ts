import type { Context } from 'hono';
import { logger } from '../../core/observability/logger';

/** Return a stable 500 envelope without disclosing worker or database internals. */
export function reportInternalError(c: Context, err: unknown, code: string, message: string): Response {
  logger.error('astrology.report_operation_failed', {
    code,
    status: 500,
    errorType: err instanceof Error ? err.name : typeof err,
  });
  return c.json({ success: false, error: { code, message } }, 500);
}

/** Worker exception text is diagnostic data, never a public report-status field. */
export function publicReportJobErrorMessage(status: unknown): string | null {
  return status === 'FAILED' ? 'Report generation failed. Please retry.' : null;
}
