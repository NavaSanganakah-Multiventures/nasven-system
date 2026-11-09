-- ==============================================================================
-- Migration: 0033_books_crm_unified_sync.sql
-- Description: Books <-> CRM Unified Relational Sync & Telephony Bridge (Rule 09)
--   * books_invoices: Add contact_id UUID REFERENCES crm_contacts(id) ON DELETE SET NULL
--   * Index on (org_id, contact_id)
--   * Backfill existing invoices linked to crm_contacts by matching email or phone
--   * Non-breaking additive migration executed atomically inside BEGIN...COMMIT
-- ==============================================================================

BEGIN;

-- 1. Add direct relational link from books_invoices to crm_contacts
ALTER TABLE books_invoices
  ADD COLUMN IF NOT EXISTS contact_id UUID REFERENCES crm_contacts(id) ON DELETE SET NULL;

-- 2. Index for sub-millisecond 360-degree customer ledger joins
CREATE INDEX IF NOT EXISTS idx_books_invoices_contact
  ON books_invoices (org_id, contact_id);

-- 3. Backfill existing invoices by matching org_id and email or phone
UPDATE books_invoices bi
SET contact_id = c.id
FROM crm_contacts c
WHERE bi.contact_id IS NULL
  AND bi.org_id = c.org_id
  AND (
    (bi.customer_email IS NOT NULL AND c.email IS NOT NULL AND LOWER(bi.customer_email) = LOWER(c.email))
    OR (bi.customer_phone IS NOT NULL AND c.phone IS NOT NULL AND bi.customer_phone = c.phone)
  );

COMMIT;

