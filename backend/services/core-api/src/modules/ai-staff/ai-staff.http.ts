/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * AI Staff — shared HTTP helpers (tenant context + error mapping)
 *
 * Kept in one file so both controllers stay well inside the Rule 12 budget.
 */

import { Context } from 'hono';
import { PolicyBlockedError, PolicyValidationError } from './ai-staff.types';

/** Tenant always comes from the verified JWT, never from the request body. */
export const orgOf = (c: Context): string => {
  const user = c.get('user') as { orgId?: string; isSuperAdmin?: boolean } | undefined;
  return String(c.get('orgId') || user?.orgId || '');
};

/** Maps domain errors to the documented HTTP codes. */
export const fail = (c: Context, err: any) => {
  if (err instanceof PolicyValidationError) {
    return c.json(
      { success: false, error: { code: err.code, message: err.message, details: err.details } },
      400
    );
  }
  if (err instanceof PolicyBlockedError) {
    return c.json(
      { success: false, error: { code: err.code, message: err.message, hint: 'Kill switch off karein' } },
      409
    );
  }
  return c.json(
    { success: false, error: { code: 'AI_STAFF_FAILED', message: err?.message || 'unexpected error' } },
    500
  );
};
