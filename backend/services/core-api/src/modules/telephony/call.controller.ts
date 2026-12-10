/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Telephony call controller — start/end an appointment's voice call.
 */

import type { Context } from 'hono';
import { fail, ok } from '../astrology/controller-utils';
import { resolveConsultOrgId } from '../astrology/consultations.service';
import { ConsultationServiceError } from '../astrology/consultations.errors';
import { startAppointmentCall, endAppointmentCall } from './call.service';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function handleError(c: Context, err: unknown, fallback: string) {
  if (err instanceof ConsultationServiceError) {
    return fail(c, err.code, err.message, err.status);
  }
  return fail(c, fallback, (err as Error).message, 500);
}

export class TelephonyCallController {
  /** POST /consultations/:id/call — originate both legs through Asterisk. */
  public static async start(c: Context) {
    const auth = c.get('astrologyAuth') as { userId?: string } | undefined;
    if (!auth?.userId) return fail(c, 'UNAUTHORIZED', 'Authentication required.', 401);

    const id = (c.req.param('id') || '').trim();
    if (!UUID_RE.test(id)) return fail(c, 'INVALID_ID', 'Invalid appointment id.', 400);

    try {
      const orgId = await resolveConsultOrgId();
      const call = await startAppointmentCall(orgId, id, auth.userId);
      return ok(c, { call });
    } catch (err) {
      return handleError(c, err, 'CALL_START_FAILED');
    }
  }

  /** POST /consultations/:id/call/end — hang up both legs. */
  public static async end(c: Context) {
    const auth = c.get('astrologyAuth') as { userId?: string } | undefined;
    if (!auth?.userId) return fail(c, 'UNAUTHORIZED', 'Authentication required.', 401);

    const id = (c.req.param('id') || '').trim();
    if (!UUID_RE.test(id)) return fail(c, 'INVALID_ID', 'Invalid appointment id.', 400);

    try {
      const orgId = await resolveConsultOrgId();
      const result = await endAppointmentCall(orgId, id, auth.userId);
      return ok(c, result);
    } catch (err) {
      return handleError(c, err, 'CALL_END_FAILED');
    }
  }
}
