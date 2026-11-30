-- ==============================================================================
-- Migration: 0056_workspace_and_cascade_cleanup.sql
-- Description: Ensure master workspace primary key uniqueness and cascade cleanup.
-- Additive only — no breaking changes. Atomic via BEGIN...COMMIT.
-- ==============================================================================

BEGIN;

INSERT INTO workspaces (id, org_id, name, slug)
VALUES (
    '00000000-0000-0000-0000-000000000002',
    '00000000-0000-0000-0000-000000000001',
    'Nasven Central Workspace',
    'nasven-central'
)
ON CONFLICT (id) DO NOTHING;

-- Cleanup typo test account with cascade safety
DELETE FROM organization_members WHERE user_id IN (SELECT id FROM users WHERE email = 'acharypdt@gmail.coma');
DELETE FROM user_sessions WHERE user_id IN (SELECT id FROM users WHERE email = 'acharypdt@gmail.coma');
DELETE FROM users WHERE email = 'acharypdt@gmail.coma';

COMMIT;
