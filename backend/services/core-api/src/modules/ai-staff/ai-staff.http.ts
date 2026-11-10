/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * AI Staff — shared HTTP helpers (tenant context + error mapping)
 *
 * Kept in one file so both controllers stay well inside the Rule 12 budget.
 */

import { Context } from 'hono';
import { PolicyBlockedError, PolicyValidationError } from './ai-staff.types';
import { publicErrorMessage } from '../../core/http/error-response';

export class NotFoundError extends Error {
  public readonly code = 'NOT_FOUND';
  constructor(message = 'Resource is org ke andar nahi mila') {
    super(message);
    this.name = 'NotFoundError';
  }
}

export class OrgContextError extends Error {
  public readonly code = 'ORG_REQUIRED';
  constructor() {
    super('Organization context required — login karke dobara koshish karein');
    this.name = 'OrgContextError';
  }
}

/** Tenant always comes from the verified JWT, never from the request body. */
export const orgOf = (c: Context): string => {
  const user = c.get('user') as { orgId?: string; isSuperAdmin?: boolean } | undefined;
  const orgId = String(c.get('orgId') || user?.orgId || '');
  if (!orgId) throw new OrgContextError();
  return orgId;
};

/** Rule 14 §2.3 — only the OWNER may move the autonomy ceiling. */
export const mayChangeCeiling = (user?: { role?: string; isSuperAdmin?: boolean }): boolean =>
  user?.isSuperAdmin === true || String(user?.role || '').toUpperCase() === 'OWNER';

/** A policy can only be executed when it is ACTIVE (not DRAFT/PAUSED). */
export const isRunnable = (status?: string | null): boolean =>
  String(status || '').toUpperCase() === 'ACTIVE';

/** Maps domain errors to the documented HTTP codes. */
export const fail = (c: Context, err: any) => {
  if (err instanceof PolicyValidationError) {
    return c.json(
      { success: false, error: { code: err.code, message: publicErrorMessage(err), details: err.details } },
      400
    );
  }
  if (err instanceof NotFoundError) {
    return c.json({ success: false, error: { code: err.code, message: publicErrorMessage(err) } }, 404);
  }
  if (err instanceof OrgContextError) {
    return c.json({ success: false, error: { code: err.code, message: publicErrorMessage(err) } }, 403);
  }
  if (err instanceof PolicyBlockedError) {
    return c.json(
      { success: false, error: { code: err.code, message: publicErrorMessage(err), hint: 'Kill switch off karein' } },
      409
    );
  }
  return c.json(
    { success: false, error: { code: 'AI_STAFF_FAILED', message: err?.message || 'unexpected error' } },
    500
  );
};
