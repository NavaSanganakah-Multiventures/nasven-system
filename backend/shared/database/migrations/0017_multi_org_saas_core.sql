-- ==============================================================================
-- Migration: 0017_multi_org_saas_core.sql
-- Description: Multi-tenant self-service SaaS core —
--   * organizations: verification lifecycle (PENDING/VERIFIED/REJECTED),
--     contact details, rejection reason
--   * users: last_active_org_id for multi-org membership switching
--   * composite B-Tree indexes for tenant queries
-- Additive only — no breaking changes. Atomic via migration runner.
-- ==============================================================================

BEGIN;

-- 1. Organization verification lifecycle
ALTER TABLE organizations
  ADD COLUMN IF NOT EXISTS verification_status VARCHAR(20) NOT NULL DEFAULT 'PENDING';

ALTER TABLE organizations
  ADD COLUMN IF NOT EXISTS verified_at TIMESTAMPTZ;

ALTER TABLE organizations
  ADD COLUMN IF NOT EXISTS verified_by UUID;

ALTER TABLE organizations
  ADD COLUMN IF NOT EXISTS contact_email VARCHAR(255);

ALTER TABLE organizations
  ADD COLUMN IF NOT EXISTS contact_phone VARCHAR(30);

ALTER TABLE organizations
  ADD COLUMN IF NOT EXISTS rejection_reason VARCHAR(500);

-- Existing (pre-SaaS) organizations are already trusted — mark them VERIFIED.
UPDATE organizations
   SET verification_status = 'VERIFIED', verified_at = CURRENT_TIMESTAMP
 WHERE verification_status = 'PENDING' AND is_active = TRUE;

-- 2. Users: remember the last active org for quick session restore
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS last_active_org_id UUID;

-- 3. Composite B-Tree indexes for tenant verification queue & membership checks
CREATE INDEX IF NOT EXISTS idx_orgs_verification_status
  ON organizations (verification_status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_org_members_user_role
  ON organization_members (user_id, is_active, role);

COMMIT;