/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Telephony call service — bridge an appointment's two legs via Asterisk.
 *
 * Flow: backend originates BOTH legs into the `nasven-call` dialplan
 * context (ConfBridge room = appointment token). Asterisk answers each leg
 * and joins the room; audio flows softphone <-> Asterisk <-> softphone and
 * never touches this server.
 *
 * The client leg prefers the PSTN trunk (mobile number) when configured;
 * otherwise it dials a SIP extension. Without either, the API answers a
 * clear TELEPHONY_NOT_CONFIGURED error and the UI keeps the Jitsi link.
 */

import { db } from '../../core/db/pool';
import { env } from '../../core/config/env';
import { ari, AriError } from './ari.client';
import { ConsultationServiceError } from '../astrology/consultations.errors';

interface CallRow {
  id: string;
  org_id: string;
  user_id: string | null;
  token: string;
  phone: string;
  consultation_mode: string;
  status: string;
  payment_status: string;
  fee_paise: string | number;
  astrologer_id: string | null;
  call_status: string;
  call_started_at: string | null;
  astrologer_sip_extension: string | null;
  astrologer_user_id: string | null;
}

function roomFor(token: string): string {
  return `NASVEN-${token.replace(/[^A-Za-z0-9-]/g, '')}`;
}

async function loadCall(orgId: string, appointmentId: string): Promise<CallRow> {
  const res = await db.query<CallRow>(
    `SELECT a.id, a.org_id, a.user_id, a.token, a.phone, a.consultation_mode,
            a.status, a.payment_status, a.fee_paise, a.astrologer_id,
            a.call_status, a.call_started_at,
            ag.sip_extension AS astrologer_sip_extension,
            ag.user_id AS astrologer_user_id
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

/** Only the client or the appointment's astrologer may control the call. */
function assertParticipant(row: CallRow, userId: string): void {
  if (row.user_id !== userId && row.astrologer_user_id !== userId) {
    throw new ConsultationServiceError('FORBIDDEN', 'You are not a participant of this appointment.', 403);
  }
}

export interface StartedCall {
  room: string;
  callStatus: string;
  astrologerChannelId: string;
  clientChannelId: string;
}

export async function startAppointmentCall(
  orgId: string,
  appointmentId: string,
  userId: string
): Promise<StartedCall> {
  if (!ari.enabled()) {
    throw new ConsultationServiceError(
      'TELEPHONY_NOT_CONFIGURED',
      'Telephony is not configured yet — use the meeting link.',
      503
    );
  }

  const row = await loadCall(orgId, appointmentId);
  assertParticipant(row, userId);

  if (row.consultation_mode !== 'call') {
    throw new ConsultationServiceError('NOT_A_CALL', 'This appointment is not a voice call.', 400);
  }
  if (row.status !== 'CONFIRMED') {
    throw new ConsultationServiceError('NOT_CONFIRMED', 'The appointment is not confirmed yet.', 409);
  }
  const paid = row.payment_status === 'PAID' || Number(row.fee_paise) <= 0;
  if (!paid) {
    throw new ConsultationServiceError('PAYMENT_REQUIRED', 'The consultation fee is not paid yet.', 402);
  }
  if (row.call_status === 'IN_PROGRESS' || row.call_status === 'RINGING') {
    throw new ConsultationServiceError('CALL_ALREADY_ACTIVE', 'This call is already active.', 409);
  }
  if (!row.astrologer_sip_extension) {
    throw new ConsultationServiceError(
      'ASTROLOGER_NOT_ON_PBX',
      'The astrologer has no phone extension on the PBX yet.',
      409
    );
  }

  const trunk = env.ASTERISK_TRUNK_ENDPOINT;
  if (!trunk) {
    throw new ConsultationServiceError(
      'TELEPHONY_NOT_CONFIGURED',
      'No PSTN trunk is configured for the client leg — use the meeting link.',
      503
    );
  }

  const context = env.ASTERISK_CALL_CONTEXT;
  const room = roomFor(row.token);
  const callerId = 'NASVEN Consult';

  // 1. Astrologer leg: their softphone rings first.
  const astrologerLeg = await ari
    .originate({
      endpoint: `PJSIP/${row.astrologer_sip_extension}`,
      context,
      callerId,
      variables: { ROOM: room, ROLE: 'astrologer', TOKEN: row.token },
    })
    .catch((err: unknown) => {
      throw mapAriError(err, 'ASTROLOGER_LEG_FAILED');
    });

  // 2. Client leg: dial the booking phone number through the trunk.
  const digits = row.phone.replace(/[^\d+]/g, '');
  const clientLeg = await ari
    .originate({
      endpoint: `${trunk}/${digits}`,
      context,
      callerId,
      variables: { ROOM: room, ROLE: 'client', TOKEN: row.token },
    })
    .catch(async (err: unknown) => {
      // Never leave the astrologer's phone ringing alone.
      await ari.hangup(astrologerLeg.id).catch(() => undefined);
      throw mapAriError(err, 'CLIENT_LEG_FAILED');
    });

  await db.query(
    `UPDATE astrology_appointments
        SET call_status = 'RINGING',
            call_room = $3,
            call_started_at = CURRENT_TIMESTAMP,
            call_channel_ids = $4::jsonb,
            updated_at = CURRENT_TIMESTAMP
      WHERE org_id = $1 AND id = $2`,
    [orgId, appointmentId, room, JSON.stringify({ astrologer: astrologerLeg.id, client: clientLeg.id })]
  );

  return {
    room,
    callStatus: 'RINGING',
    astrologerChannelId: astrologerLeg.id,
    clientChannelId: clientLeg.id,
  };
}

export async function endAppointmentCall(
  orgId: string,
  appointmentId: string,
  userId: string
): Promise<{ callStatus: string; durationSeconds: number }> {
  const row = await loadCall(orgId, appointmentId);
  assertParticipant(row, userId);

  const channels = await db.query<{ call_channel_ids: Record<string, string> | null }>(
    'SELECT call_channel_ids FROM astrology_appointments WHERE org_id = $1 AND id = $2',
    [orgId, appointmentId]
  );
  const ids = channels.rows[0]?.call_channel_ids || {};
  for (const id of Object.values(ids)) {
    await ari.hangup(id).catch(() => undefined);
  }

  const duration = row.call_started_at
    ? Math.max(0, Math.round((Date.now() - new Date(row.call_started_at).getTime()) / 1000))
    : 0;

  await db.query(
    `UPDATE astrology_appointments
        SET call_status = 'COMPLETED',
            call_ended_at = CURRENT_TIMESTAMP,
            call_duration_seconds = $3,
            updated_at = CURRENT_TIMESTAMP
      WHERE org_id = $1 AND id = $2`,
    [orgId, appointmentId, duration]
  );

  return { callStatus: 'COMPLETED', durationSeconds: duration };
}

function mapAriError(err: unknown, code: string): Error {
  if (err instanceof ConsultationServiceError) return err;
  if (err instanceof AriError) {
    return new ConsultationServiceError(code, err.message, err.status >= 500 ? 502 : 409);
  }
  return new ConsultationServiceError(code, 'Asterisk did not accept the call.', 502);
}
