/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * LiveKit call controller — mint a room token for an appointment.
 */

import type { Context } from 'hono';
import { db } from '../../core/db/pool';
import { fail, ok } from '../astrology/controller-utils';
import { resolveConsultOrgId } from '../astrology/consultations.service';
import { ConsultationServiceError } from '../astrology/consultations.errors';
import { createLiveKitToken, livekitEnabled, livekitUrl, roomForToken } from './livekit.token';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface CallRow {
  id: string;
  user_id: string | null;
  token: string;
  consultation_mode: string;
  status: string;
  payment_status: string;
  fee_paise: string | number;
  astrologer_user_id: string | null;
  client_name: string;
  astrologer_name: string | null;
}

async function loadCall(orgId: string, appointmentId: string): Promise<CallRow> {
  const res = await db.query<CallRow>(
    `SELECT a.id, a.user_id, a.token, a.consultation_mode, a.status,
            a.payment_status, a.fee_paise, a.client_name,
            ag.user_id AS astrologer_user_id, ag.display_name AS astrologer_name
       FROM astrology_appointments a
       LEFT JOIN astrologers ag ON ag.id = a.astrologer_id
      WHERE a.org_id = $1 AND a.id = $2
      LIMIT 1`,
    [orgId, appointmentId]
  );
  const row = res.rows[0];
  if (!row) {
    throw new ConsultationServiceError('APPOINTMENT_NOT_FOUND', 'Appointment not found.', 404);
  }
  return row;
}

function handleError(c: Context, err: unknown, fallback: string) {
  if (err instanceof ConsultationServiceError) {
    return fail(c, err.code, err.message, err.status);
  }
  return fail(c, fallback, (err as Error).message, 500);
}

export class LiveKitCallController {
  /** POST /consultations/:id/call/token — room token for the signed-in participant. */
  public static async token(c: Context) {
    const auth = c.get('astrologyAuth') as { userId?: string } | undefined;
    if (!auth?.userId) return fail(c, 'UNAUTHORIZED', 'Authentication required.', 401);

    const id = (c.req.param('id') || '').trim();
    if (!UUID_RE.test(id)) return fail(c, 'INVALID_ID', 'Invalid appointment id.', 400);

    try {
      if (!livekitEnabled()) {
        throw new ConsultationServiceError('TELEPHONY_NOT_CONFIGURED', 'Calling is not configured yet.', 503);
      }
      const orgId = await resolveConsultOrgId();
      const row = await loadCall(orgId, id);

      const isClient = row.user_id === auth.userId;
      const isAstrologer = row.astrologer_user_id === auth.userId;
      if (!isClient && !isAstrologer) {
        throw new ConsultationServiceError('FORBIDDEN', 'You are not a participant of this appointment.', 403);
      }
      if (row.consultation_mode !== 'call' && row.consultation_mode !== 'video') {
        throw new ConsultationServiceError('NOT_A_CALL', 'This appointment is not an online consultation.', 400);
      }
      if (row.status !== 'CONFIRMED') {
        throw new ConsultationServiceError('NOT_CONFIRMED', 'The appointment is not confirmed yet.', 409);
      }
      const paid = row.payment_status === 'PAID' || Number(row.fee_paise) <= 0;
      if (!paid) {
        throw new ConsultationServiceError('PAYMENT_REQUIRED', 'The consultation fee is not paid yet.', 402);
      }

      const room = roomForToken(row.token);
      const identity = `${isAstrologer ? 'astrologer' : 'client'}-${auth.userId}`;
      const token = createLiveKitToken({
        room,
        identity,
        name: isAstrologer ? row.astrologer_name || 'Astrologer' : row.client_name,
        canPublish: true,
      });

      // First token issue marks the call as started (best effort).
      await db.query(
        `UPDATE astrology_appointments
            SET call_status = CASE WHEN call_status IN ('NONE', 'COMPLETED', 'FAILED', 'MISSED')
                                   THEN 'IN_PROGRESS' ELSE call_status END,
                call_room = $3,
                call_started_at = COALESCE(call_started_at, CURRENT_TIMESTAMP),
                updated_at = CURRENT_TIMESTAMP
          WHERE org_id = $1 AND id = $2`,
        [orgId, id, room]
      ).catch(() => undefined);

      return ok(c, {
        url: livekitUrl(),
        token,
        room,
        role: isAstrologer ? 'astrologer' : 'client',
      });
    } catch (err) {
      return handleError(c, err, 'CALL_TOKEN_FAILED');
    }
  }

  /**
   * POST /consultations/:id/call/end — close a call that has finished.
   *
   * The token endpoint opens a call (call_status IN_PROGRESS) but nothing
   * ever closed it, so a finished consultation stayed "in progress" forever
   * and no duration was ever recorded. Either participant may report the end.
   */
  public static async end(c: Context) {
    const auth = c.get('astrologyAuth') as { userId?: string } | undefined;
    if (!auth?.userId) return fail(c, 'UNAUTHORIZED', 'Authentication required.', 401);

    const id = (c.req.param('id') || '').trim();
    if (!UUID_RE.test(id)) return fail(c, 'INVALID_ID', 'Invalid appointment id.', 400);

    try {
      const orgId = await resolveConsultOrgId();
      const row = await loadCall(orgId, id);

      const isClient = row.user_id === auth.userId;
      const isAstrologer = row.astrologer_user_id === auth.userId;
      if (!isClient && !isAstrologer) {
        throw new ConsultationServiceError('FORBIDDEN', 'You are not a participant of this appointment.', 403);
      }

      // Idempotent: closing an already closed call keeps the first outcome.
      await db.query(
        `UPDATE astrology_appointments
            SET call_status = CASE WHEN call_status = 'IN_PROGRESS' THEN 'COMPLETED' ELSE call_status END,
                call_ended_at = COALESCE(call_ended_at, CURRENT_TIMESTAMP),
                call_duration_seconds = CASE
                  WHEN call_started_at IS NOT NULL
                    THEN GREATEST(0, EXTRACT(EPOCH FROM (COALESCE(call_ended_at, CURRENT_TIMESTAMP) - call_started_at))::int)
                  ELSE call_duration_seconds
                END,
                updated_at = CURRENT_TIMESTAMP
          WHERE org_id = $1 AND id = $2`,
        [orgId, id]
      );

      return ok(c, { id, status: 'COMPLETED' });
    } catch (err) {
      return handleError(c, err, 'CALL_END_FAILED');
    }
  }
}
