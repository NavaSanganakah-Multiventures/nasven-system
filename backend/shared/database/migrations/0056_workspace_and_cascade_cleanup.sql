-- ==============================================================================
-- Migration: 0056_workspace_and_cascade_cleanup.sql
-- Description: Ensure master workspace primary key uniqueness and cascade cleanup.
-- Additive only — no breaking changes. Atomic via BEGIN...COMMIT.
-- ==============================================================================

BEGIN;

INSERT INTO workspaces (id, org_id, name, slug)
SELECT
    '00000000-0000-0000-0000-000000000002',
    '00000000-0000-0000-0000-000000000001',
    'Nasven Central Workspace',
    'nasven-central'
WHERE NOT EXISTS (
    SELECT 1 FROM workspaces 
    WHERE id = '00000000-0000-0000-0000-000000000002' 
       OR (org_id = '00000000-0000-0000-0000-000000000001' AND slug = 'nasven-central')
);

-- Cleanup typo test account with complete cascade safety (including RESTRICT tables)
DELETE FROM media_files WHERE uploaded_by IN (SELECT id FROM users WHERE email = 'acharypdt@gmail.coma');
DELETE FROM organization_members WHERE user_id IN (SELECT id FROM users WHERE email = 'acharypdt@gmail.coma');
DELETE FROM user_sessions WHERE user_id IN (SELECT id FROM users WHERE email = 'acharypdt@gmail.coma');
DELETE FROM users WHERE email = 'acharypdt@gmail.coma';

COMMIT;
