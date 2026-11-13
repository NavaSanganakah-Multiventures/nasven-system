-- ==============================================================================
-- NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
-- Migration 0045: Organization Hygiene (संगठन स्वच्छता)
--
-- Why: five code paths created organizations, and the test suites created one
-- per run ("Plivo Enterprise Org …", "Marketplace Enterprise Org …", "CRM 360
-- Org …"). Nothing ever deleted them, so the admin list mixed real clients with
-- test residue. This migration makes the difference visible and permanent.
--
-- Rule 04 (additive only), Rule 10 (indexes), Rule 16 §11.1 (honest status),
-- Rule 17 §3.3 (organizations are never hard-deleted).
-- ==============================================================================

BEGIN;

-- 1. How did this organization come to exist?
--    ADMIN        — created by a superadmin from the console (POST /system/tenants)
--    REGISTER     — created during self-registration with an org name
--    SELF_SERVICE — created by the org-creation flow (LMS) or ensure-business-org
--    SEED         — created by a migration (the master organization)
--    TEST         — created by an automated test run
ALTER TABLE organizations
    ADD COLUMN IF NOT EXISTS created_via VARCHAR(30) NOT NULL DEFAULT 'ADMIN';

-- 2. Is this row test residue? Never deleted — flagged, filtered, and reviewable.
ALTER TABLE organizations
    ADD COLUMN IF NOT EXISTS is_test BOOLEAN NOT NULL DEFAULT FALSE;

-- 3. Backfill the master organization so history reads correctly.
UPDATE organizations
   SET created_via = 'SEED'
 WHERE slug = 'navasanganakah'
   AND created_via = 'ADMIN';

-- 4. Bounded listing: "real orgs, newest first" and "test orgs, newest first".
CREATE INDEX IF NOT EXISTS idx_orgs_is_test_created
    ON organizations (is_test, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_orgs_type_active_created
    ON organizations (org_type, is_active, created_at DESC);

-- 5. Organizations are never hard-deleted (Rule 16 §6.3, Rule 17 §3.3).
--    Test rows are the single exception, so a deliberate human clean-up stays
--    possible without a superuser bypass.
CREATE OR REPLACE FUNCTION nasven_block_org_delete() RETURNS trigger AS $$
BEGIN
    IF OLD.is_test THEN
        RETURN OLD;
    END IF;
    RAISE EXCEPTION
        'organizations rows are never deleted (Rule 16 §6.3): mark is_active = false instead';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_block_org_delete ON organizations;
CREATE TRIGGER trg_block_org_delete
    BEFORE DELETE ON organizations
    FOR EACH ROW
    EXECUTE FUNCTION nasven_block_org_delete();

COMMIT;
