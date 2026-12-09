/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrologer Marketplace — Date-specific slot availability.
 *
 * Slots are generated from the astrologer's weekly windows, then filtered by
 * confirmed/pending appointments and date-specific time off. The DB partial
 * unique index remains the final atomic guard; this layer only gives the user
 * a friendly "already booked" answer.
 */

import { db } from '../../core/db/pool';
import { AstrologerServiceError } from './astrologers.errors';
import type { SlotAvailability } from './astrologers.types';

export function weekdayOf(date: string): number {
  return new Date(`${date}T00:00:00Z`).getUTCDay();
}

function toMinutes(time: string): number {
  const [h, m] = time.split(':').map((part) => Number(part));
  return h * 60 + (m || 0);
}

function toLabel(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

interface WindowRow {
  start_time: string;
  end_time: string;
  slot_minutes: number;
}

export async function getAstrologerAvailability(
  orgId: string,
  astrologerId: string,
  date: string
): Promise<{ date: string; weekday: number; slots: SlotAvailability[] }> {
  const astrologer = await db.query<{ id: string }>(
    `SELECT id FROM astrologers
      WHERE org_id = $1 AND id = $2 AND is_active = TRUE AND kyc_status = 'VERIFIED'
      LIMIT 1`,
    [orgId, astrologerId]
  );
  if (!astrologer.rows[0]) {
    throw new AstrologerServiceError('ASTROLOGER_NOT_FOUND', 'Astrologer not found.', 404);
  }

  const weekday = weekdayOf(date);
  const [windows, timeOff, booked] = await Promise.all([
    db.query<WindowRow>(
      `SELECT start_time::text, end_time::text, slot_minutes
         FROM astrologer_slots
        WHERE org_id = $1 AND astrologer_id = $2 AND weekday = $3 AND is_active = TRUE
        ORDER BY start_time ASC`,
      [orgId, astrologerId, weekday]
    ),
    db.query<{ id: string }>(
      `SELECT id FROM astrologer_time_off
        WHERE org_id = $1 AND astrologer_id = $2 AND off_date = $3::date
        LIMIT 1`,
      [orgId, astrologerId, date]
    ),
    db.query<{ preferred_slot: string }>(
      `SELECT preferred_slot FROM astrology_appointments
        WHERE org_id = $1 AND astrologer_id = $2 AND preferred_date = $3
          AND status IN ('PENDING', 'CONFIRMED')
        LIMIT 100`,
      [orgId, astrologerId, date]
    ),
  ]);

  if (timeOff.rows[0]) {
    return { date, weekday, slots: [] };
  }

  const taken = new Set(booked.rows.map((row) => row.preferred_slot));
  const slots: SlotAvailability[] = [];
  for (const window of windows.rows) {
    const start = toMinutes(window.start_time);
    const end = toMinutes(window.end_time);
    const step = Math.max(10, Number(window.slot_minutes) || 30);
    for (let minute = start; minute + step <= end && slots.length < 100; minute += step) {
      const label = toLabel(minute);
      slots.push({ slot: label, available: !taken.has(label) });
    }
  }
  return { date, weekday, slots };
}

export async function assertAstrologerSlotAvailable(
  orgId: string,
  astrologerId: string,
  date: string,
  slot: string
): Promise<void> {
  const { slots } = await getAstrologerAvailability(orgId, astrologerId, date);
  const match = slots.find((entry) => entry.slot === slot);
  if (!match || !match.available) {
    throw new AstrologerServiceError(
      'SLOT_UNAVAILABLE',
      'चुना गया समय-स्लॉट उपलब्ध नहीं है। कृपया दूसरा समय चुनें।',
      409
    );
  }
}
