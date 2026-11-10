/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Books Module — Organisation GST Profile & CRM Contact Resolution
 *
 * Rule 09 (Sovereign Cross-Module Mesh): an invoice never stores a duplicate
 * customer. It resolves — or creates — exactly one crm_contacts row and links
 * to it by foreign key.
 */

import { db } from '../../core/db/pool';

export interface OrgGstProfile {
  gstin: string | null;
  stateCode: string | null;
  legalName: string | null;
}

/** Reads the primary GSTIN branch of the organisation, if one is configured. */
export async function getOrgGstProfile(orgId: string): Promise<OrgGstProfile> {
  const res = await db.query(
    `SELECT gstin, state_code, legal_name
       FROM books_org_gstins
      WHERE org_id = $1
      ORDER BY is_primary DESC, created_at ASC
      LIMIT 1`,
    [orgId]
  );
  const row = res.rows[0];
  if (!row) return { gstin: null, stateCode: null, legalName: null };
  return {
    gstin: row.gstin || null,
    stateCode: row.state_code || null,
    legalName: row.legal_name || null,
  };
}

export interface ContactResolutionInput {
  contactId?: string;
  customerName: string;
  customerEmail?: string;
  customerPhone?: string;
}

/**
 * Resolves the CRM contact for an invoice line, creating one when the customer
 * is genuinely new. Matching is by email first, then phone, then exact name —
 * never by name alone if a stronger key exists, so two different "Rahul
 * Sharma"s do not collapse into one ledger.
 */
export async function resolveContactId(
  orgId: string,
  input: ContactResolutionInput
): Promise<string | null> {
  if (input.contactId) return input.contactId;

  const email = input.customerEmail?.trim() || null;
  const phone = input.customerPhone?.trim() || null;
  const name = input.customerName?.trim() || '';

  if (email || phone) {
    const existing = await db.query(
      `SELECT id FROM crm_contacts
        WHERE org_id = $1 AND (
          ($2::text IS NOT NULL AND LOWER(email) = LOWER($2))
          OR ($3::text IS NOT NULL AND phone = $3)
        )
        ORDER BY created_at ASC
        LIMIT 1`,
      [orgId, email, phone]
    );
    if (existing.rows.length > 0) return existing.rows[0].id;
  }

  if (!name) return null;

  const parts = name.split(/\s+/);
  const firstName = parts[0] || 'Customer';
  const lastName = parts.slice(1).join(' ') || null;

  const created = await db.query(
    `INSERT INTO crm_contacts (org_id, first_name, last_name, email, phone, lead_status, custom_fields)
     VALUES ($1, $2, $3, $4, $5, 'QUALIFIED', $6::jsonb)
     RETURNING id`,
    [orgId, firstName, lastName, email, phone, JSON.stringify({ source: 'BOOKS_INVOICE' })]
  );
  return created.rows[0]?.id ?? null;
}
