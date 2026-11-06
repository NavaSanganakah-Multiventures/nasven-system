-- ==============================================================================
-- Migration: 0026_institutional_enrollment_policies.sql
-- NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
-- Institutional Enrollment Limit Policies & Organization-Scoped Role Optimization
-- Enforces:
-- 1. Single active regular school/gurukul enrollment rule (statutory TC requirement)
-- 2. Performance indexes for organization-scoped role lookups and multi-org switches
-- 3. Default institutional policy initialization for educational organizations
-- ==============================================================================

-- 1. Index on organization_members for fast role and multi-org resolution
CREATE INDEX IF NOT EXISTS idx_org_members_user_role 
ON organization_members (user_id, role, is_active);

CREATE INDEX IF NOT EXISTS idx_org_members_active_lookup 
ON organization_members (user_id, org_id, is_active);

-- 2. Index on organizations for org_type queries
CREATE INDEX IF NOT EXISTS idx_orgs_type_active 
ON organizations (org_type, is_active);

-- 3. Initialize default institutional rules on existing educational institutes
UPDATE organizations
SET module_settings = jsonb_set(
    COALESCE(module_settings, '{}'::jsonb),
    '{institutional_rules}',
    '{
        "enforce_single_school_enrollment": true,
        "max_concurrent_institute_enrollments": 1,
        "allow_concurrent_coaching": true
    }'::jsonb,
    true
)
WHERE org_type IN ('SCHOOL', 'GURUKUL', 'COLLEGE')
  AND (module_settings->'institutional_rules') IS NULL;

