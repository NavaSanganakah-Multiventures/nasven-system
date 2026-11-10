/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Universal Data Mesh — contact resolver (Rule 09)
 *
 * One place that answers "is this string a contact id?" and "which CRM contact
 * does this user / phone / email belong to?". Every lookup is:
 *   - org-scoped (no cross-tenant reads),
 *   - index-backed (idx_crm_email, idx_crm_org_phone) so a ticket create or a
 *     call log never scans crm_contacts,
 *   - deterministic (oldest contact wins, the same tie-break the 0039 backfill
 *     uses), so the mesh never links the wrong person.
 */

import { db } from '../db/pool';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** True only for a canonical UUID string. */
export const isUuid = (value?: string | null): boolean =>
  typeof value === 'string' && UUID_PATTERN.test(value);

/**
 * `contact_id` columns are UUID FKs to crm_contacts. A caller may pass a lead or
 * deal id by mistake; writing that fails the insert (22P02) or violates the FK
 * (23503), so anything that is not a UUID becomes NULL.
 */
export const asContactId = (value?: string | null): string | null =>
  isUuid(value) ? (value as string) : null;

/** Oldest contact wins — same tie-break as the migration 0039 backfill. */
const DETERMINISTIC_PICK = 'ORDER BY created_at ASC, id ASC LIMIT 1';

export const resolveContactIdByEmail = async (
  orgId: string,
  email?: string | null
): Promise<string | null> => {
  const value = (email || '').trim();
  if (!orgId || !value) return null;

  // Both branches are `column = constant`, so idx_crm_email (org_id, email)
  // serves the lookup; LOWER($2) covers rows stored before emails were lowercased.
  const res = await db.query(
    `SELECT id FROM crm_contacts
      WHERE org_id = $1
        AND email IS NOT NULL
        AND (email = $2 OR email = LOWER($2))
      ${DETERMINISTIC_PICK}`,
    [orgId, value]
  );
  return res.rows[0]?.id || null;
};

export const resolveContactIdByPhone = async (
  orgId: string,
  phone?: string | null
): Promise<string | null> => {
  const value = (phone || '').trim();
  if (!orgId || !value) return null;

  const res = await db.query(
    `SELECT id FROM crm_contacts
      WHERE org_id = $1 AND phone = $2
      ${DETERMINISTIC_PICK}`,
    [orgId, value]
  );
  return res.rows[0]?.id || null;
};

/** Resolves the CRM contact behind a platform user (email first, then phone). */
export const resolveContactIdForUser = async (
  orgId: string,
  userId?: string | null
): Promise<string | null> => {
  if (!orgId || !isUuid(userId)) return null;

  const userRes = await db.query(`SELECT email, phone FROM users WHERE id = $1`, [userId]);
  if (userRes.rows.length === 0) return null;

  const { email, phone } = userRes.rows[0] as { email?: string | null; phone?: string | null };
  return (await resolveContactIdByEmail(orgId, email)) || (await resolveContactIdByPhone(orgId, phone));
};
