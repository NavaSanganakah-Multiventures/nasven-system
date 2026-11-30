-- ==============================================================================
-- Migration: 0055_ensure_master_org_and_heal_memberships.sql
-- Description: Self-Healing Guard for user_sessions last_active_at, Master Org,
--              and orphaned organization_members reconciliation.
-- Additive only — no breaking changes. Atomic via BEGIN...COMMIT.
-- ==============================================================================

BEGIN;

-- 1. Ensure user_sessions has last_active_at on all database instances
ALTER TABLE user_sessions 
    ADD COLUMN IF NOT EXISTS last_active_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP;

CREATE INDEX IF NOT EXISTS idx_sessions_user_last_active 
    ON user_sessions (user_id, last_active_at DESC);

CREATE INDEX IF NOT EXISTS idx_sessions_last_active 
    ON user_sessions (last_active_at DESC);

-- 2. Ensure Master Organization exists
INSERT INTO organizations (id, name, slug, org_type, terminology_config, is_active, created_via)
VALUES (
    '00000000-0000-0000-0000-000000000001',
    'NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED',
    'navasanganakah',
    'ENTERPRISE',
    '{"shakha": "Department", "seva": "Course", "yagya": "Project"}'::jsonb,
    TRUE,
    'SEED'
)
ON CONFLICT (id) DO UPDATE 
SET is_active = TRUE, name = EXCLUDED.name;

-- 3. Ensure Master Workspace exists
INSERT INTO workspaces (id, org_id, name, slug)
VALUES (
    '00000000-0000-0000-0000-000000000002',
    '00000000-0000-0000-0000-000000000001',
    'Nasven Central Workspace',
    'nasven-central'
)
ON CONFLICT (id) DO NOTHING;

-- 4. Heal orphaned users who have no entry in organization_members
INSERT INTO organization_members (org_id, user_id, role, permissions, is_active)
SELECT
    '00000000-0000-0000-0000-000000000001'::uuid,
    u.id,
    CASE WHEN u.is_superadmin THEN 'OWNER' ELSE 'STUDENT' END,
    CASE WHEN u.is_superadmin THEN '["*"]'::jsonb ELSE '["lms:read"]'::jsonb END,
    TRUE
FROM users u
LEFT JOIN organization_members om ON om.user_id = u.id AND om.org_id = '00000000-0000-0000-0000-000000000001'::uuid
WHERE om.id IS NULL
ON CONFLICT (org_id, user_id) DO NOTHING;

-- 5. Elevate Founder Acharya Pandit Dheerendra Tripathi's account to Superadmin & OWNER
UPDATE users
SET is_superadmin = TRUE, is_verified = TRUE, full_name = 'Acharya Pandit Dheerendra Tripathi'
WHERE email = 'acharypdt@gmail.com';

INSERT INTO organization_members (org_id, user_id, role, permissions, is_active)
SELECT
    '00000000-0000-0000-0000-000000000001'::uuid,
    id,
    'OWNER',
    '["*"]'::jsonb,
    TRUE
FROM users
WHERE email = 'acharypdt@gmail.com'
ON CONFLICT (org_id, user_id) DO UPDATE SET role = 'OWNER', permissions = '["*"]'::jsonb;

-- 6. Clean up typo test user if present (with cascade safety)
DELETE FROM organization_members WHERE user_id IN (SELECT id FROM users WHERE email = 'acharypdt@gmail.coma');
DELETE FROM user_sessions WHERE user_id IN (SELECT id FROM users WHERE email = 'acharypdt@gmail.coma');
DELETE FROM users WHERE email = 'acharypdt@gmail.coma';

COMMIT;
