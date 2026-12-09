/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrologer Marketplace — Services & Weekly Availability Windows CRUD.
 *
 * Rule 12 compliant (< 250 lines). Every query filters by org_id (Rule 10).
 */

import { db } from '../../core/db/pool';
import { AstrologerServiceError } from './astrologers.errors';
import type {
  AstrologerServiceInput,
  AstrologerServiceRow,
  AstrologerSlotRow,
  WeeklySlotInput,
} from './astrologers.types';

export function slugify(value: string): string {
  const slug = value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return slug || 'service';
}

async function uniqueSlug(
  orgId: string,
  astrologerId: string,
  base: string,
  excludeId?: string
): Promise<string> {
  for (let i = 0; i < 30; i += 1) {
    const candidate = i === 0 ? base : `${base}-${i + 1}`;
    const clash = await db.query<{ id: string }>(
      `SELECT id FROM astrologer_services
        WHERE org_id = $1 AND astrologer_id = $2 AND slug = $3
          AND ($4::uuid IS NULL OR id <> $4::uuid)
        LIMIT 1`,
      [orgId, astrologerId, candidate, excludeId ?? null]
    );
    if (!clash.rows[0]) return candidate;
  }
  return `${base}-${Date.now().toString(36)}`;
}

export async function listOwnServices(
  orgId: string,
  astrologerId: string
): Promise<AstrologerServiceRow[]> {
  const res = await db.query<AstrologerServiceRow>(
    `SELECT * FROM astrologer_services
      WHERE org_id = $1 AND astrologer_id = $2
      ORDER BY sort_order ASC, fee_paise ASC
      LIMIT 100`,
    [orgId, astrologerId]
  );
  return res.rows.map((row) => ({ ...row, fee_paise: Number(row.fee_paise) }));
}

export async function upsertOwnService(
  orgId: string,
  astrologerId: string,
  input: AstrologerServiceInput,
  serviceId?: string
): Promise<AstrologerServiceRow> {
  const baseSlug = slugify(input.slug || input.title);
  const slug = await uniqueSlug(orgId, astrologerId, baseSlug, serviceId);

  if (serviceId) {
    const updated = await db.query<AstrologerServiceRow>(
      `UPDATE astrologer_services
          SET slug = $3, title = $4, description = $5, duration_minutes = $6,
              fee_paise = $7, currency = $8, product_code = $9, supported_modes = $10,
              sort_order = $11, is_active = $12, updated_at = CURRENT_TIMESTAMP
        WHERE org_id = $1 AND astrologer_id = $2 AND id = $13
        RETURNING *`,
      [
        orgId,
        astrologerId,
        slug,
        input.title,
        input.description || null,
        input.durationMinutes,
        input.feePaise,
        input.currency || 'INR',
        input.productCode || null,
        input.supportedModes,
        input.sortOrder || 0,
        input.isActive !== false,
        serviceId,
      ]
    );
    if (!updated.rows[0]) {
      throw new AstrologerServiceError('SERVICE_NOT_FOUND', 'Service not found.', 404);
    }
    return { ...updated.rows[0], fee_paise: Number(updated.rows[0].fee_paise) };
  }

  const inserted = await db.query<AstrologerServiceRow>(
    `INSERT INTO astrologer_services
       (org_id, astrologer_id, slug, title, description, duration_minutes, fee_paise,
        currency, product_code, supported_modes, sort_order, is_active)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
     RETURNING *`,
    [
      orgId,
      astrologerId,
      slug,
      input.title,
      input.description || null,
      input.durationMinutes,
      input.feePaise,
      input.currency || 'INR',
      input.productCode || null,
      input.supportedModes,
      input.sortOrder || 0,
      input.isActive !== false,
    ]
  );
  return { ...inserted.rows[0], fee_paise: Number(inserted.rows[0].fee_paise) };
}

export async function deleteOwnService(
  orgId: string,
  astrologerId: string,
  serviceId: string
): Promise<void> {
  const res = await db.query<{ id: string }>(
    `DELETE FROM astrologer_services
      WHERE org_id = $1 AND astrologer_id = $2 AND id = $3
      RETURNING id`,
    [orgId, astrologerId, serviceId]
  );
  if (!res.rows[0]) {
    throw new AstrologerServiceError('SERVICE_NOT_FOUND', 'Service not found.', 404);
  }
}

export async function listOwnSlots(
  orgId: string,
  astrologerId: string
): Promise<AstrologerSlotRow[]> {
  const res = await db.query<AstrologerSlotRow>(
    `SELECT * FROM astrologer_slots
      WHERE org_id = $1 AND astrologer_id = $2
      ORDER BY weekday ASC, start_time ASC
      LIMIT 100`,
    [orgId, astrologerId]
  );
  return res.rows;
}

async function insertSlots(
  q: (text: string, params?: unknown[]) => Promise<{ rows: unknown[] }>,
  orgId: string,
  astrologerId: string,
  slots: WeeklySlotInput[]
): Promise<void> {
  for (const slot of slots) {
    await q(
      `INSERT INTO astrologer_slots
         (org_id, astrologer_id, weekday, start_time, end_time, slot_minutes, is_active)
       VALUES ($1, $2, $3, $4::time, $5::time, $6, TRUE)`,
      [orgId, astrologerId, slot.weekday, slot.startTime, slot.endTime, slot.slotMinutes]
    );
  }
}

/** Replaces the whole weekly window set in one atomic unit when possible. */
export async function replaceWeeklySlots(
  orgId: string,
  astrologerId: string,
  slots: WeeklySlotInput[]
): Promise<AstrologerSlotRow[]> {
  const del = (q: (text: string, params?: unknown[]) => Promise<unknown>) =>
    q(`DELETE FROM astrologer_slots WHERE org_id = $1 AND astrologer_id = $2`, [
      orgId,
      astrologerId,
    ]);

  if (db.isMock) {
    await del((text, params) => db.query(text, params));
    await insertSlots(
      (text, params) => db.query(text, params),
      orgId,
      astrologerId,
      slots
    );
  } else {
    await db.transaction(async (q) => {
      await del(q);
      await insertSlots(q, orgId, astrologerId, slots);
    });
  }
  return listOwnSlots(orgId, astrologerId);
}
