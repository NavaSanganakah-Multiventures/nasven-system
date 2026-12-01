/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Universal Data Mesh — UUID helpers (Rule 09)
 *
 * Phase D1: the CRM contact lookups were removed. Core no longer reads
 * `crm_contacts`; retiring modules may only link an explicit UUID contact id,
 * so a lead/deal id or a phone/email lookup can never create a hidden mesh edge.
 */

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** True only for a canonical UUID string. */
export const isUuid = (value?: string | null): boolean =>
  typeof value === 'string' && UUID_PATTERN.test(value);

/**
 * `contact_id` columns are UUID FKs. A caller may pass a lead or deal id by
 * mistake; writing that fails the insert (22P02) or violates the FK (23503), so
 * anything that is not a UUID becomes NULL.
 */
export const asContactId = (value?: string | null): string | null =>
  isUuid(value) ? (value as string) : null;
