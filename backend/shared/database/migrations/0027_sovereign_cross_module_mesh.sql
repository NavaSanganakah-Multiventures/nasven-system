-- ==============================================================================
-- Migration: 0027_sovereign_cross_module_mesh.sql
-- Description: Sovereign In-Database Cross-Module Mesh (Rule 09)
--   * organizations: default enabled_modules in module_settings
--   * books_invoices: source_module & source_ref_id for cross-module fee/billing linking
--   * crm_contacts: optional user_id link for 360-degree unified client/student profiles
-- Additive only — no breaking changes. Atomic via migration runner.
-- ==============================================================================

BEGIN;

-- 1. Cross-module source tracking on invoices
ALTER TABLE books_invoices
  ADD COLUMN IF NOT EXISTS source_module VARCHAR(50) NOT NULL DEFAULT 'MANUAL';

ALTER TABLE books_invoices
  ADD COLUMN IF NOT EXISTS source_ref_id VARCHAR(100);

CREATE INDEX IF NOT EXISTS idx_books_invoices_source
  ON books_invoices (org_id, source_module, source_ref_id);

-- 2. Direct user identity linkage on CRM contacts
ALTER TABLE crm_contacts
  ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES users(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_crm_contacts_user_id
  ON crm_contacts (org_id, user_id);

-- 3. Populate default enabled_modules in module_settings if empty
UPDATE organizations
   SET module_settings = jsonb_set(
         COALESCE(module_settings, '{}'::jsonb),
         '{enabled_modules}',
         CASE 
           WHEN org_type IN ('GURUKUL', 'SCHOOL', 'COLLEGE') THEN '["lms", "books", "desk"]'::jsonb
           WHEN org_type = 'BUSINESS' THEN '["books", "crm", "desk"]'::jsonb
           ELSE '["lms", "books", "crm", "astrology", "desk", "yagya"]'::jsonb
         END,
         true
       )
 WHERE module_settings->'enabled_modules' IS NULL;

COMMIT;

