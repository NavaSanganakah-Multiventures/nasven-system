-- ==============================================================================
-- NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
-- Migration 0049: Audit coverage for project-management tables (P3, gap G2)
-- The application wrote audit rows for projects only; milestones, tasks, issues
-- and timelogs were invisible to the client timeline. A DB trigger guarantees
-- coverage no future code path can forget.
-- Rule 04 (additive only), Rule 15 (observability), Rule 16 §6
-- ==============================================================================

BEGIN;

CREATE OR REPLACE FUNCTION portal_pm_audit_trigger() RETURNS TRIGGER AS $$
DECLARE
    rec JSONB;
    v_org UUID;
    v_action TEXT;
    v_target TEXT;
    v_meta JSONB;
BEGIN
    IF TG_OP = 'DELETE' THEN
        rec := to_jsonb(OLD);
    ELSE
        rec := to_jsonb(NEW);
    END IF;

    v_org := (rec->>'org_id')::uuid;
    IF v_org IS NULL THEN
        RETURN NULL; -- nothing to attribute; never write an orphan audit row
    END IF;

    v_action := upper(TG_TABLE_NAME) || '_' || TG_OP;
    v_target := left(TG_TABLE_NAME || ':' || (rec->>'id'), 150);
    v_meta := jsonb_strip_nulls(jsonb_build_object(
        'project_id',   rec->>'project_id',
        'milestone_id', rec->>'milestone_id',
        'status',       rec->>'status',
        'title',        left(coalesce(rec->>'title', rec->>'name'), 150)
    ));

    BEGIN
        INSERT INTO portal_audit_log (org_id, actor, actor_type, action, target, meta_jsonb)
        VALUES (v_org, 'SYSTEM', 'AGENT', left(v_action, 100), v_target, v_meta);
    EXCEPTION WHEN OTHERS THEN
        -- Non-blocking: audit failure must never roll back client PM operations
        RAISE WARNING 'portal_pm_audit_trigger failed: %', SQLERRM;
    END;

    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_portal_milestones_audit ON portal_milestones;
CREATE TRIGGER trg_portal_milestones_audit
    AFTER INSERT OR UPDATE OR DELETE ON portal_milestones
    FOR EACH ROW EXECUTE FUNCTION portal_pm_audit_trigger();

DROP TRIGGER IF EXISTS trg_portal_tasks_audit ON portal_tasks;
CREATE TRIGGER trg_portal_tasks_audit
    AFTER INSERT OR UPDATE OR DELETE ON portal_tasks
    FOR EACH ROW EXECUTE FUNCTION portal_pm_audit_trigger();

DROP TRIGGER IF EXISTS trg_portal_issues_audit ON portal_issues;
CREATE TRIGGER trg_portal_issues_audit
    AFTER INSERT OR UPDATE OR DELETE ON portal_issues
    FOR EACH ROW EXECUTE FUNCTION portal_pm_audit_trigger();

DROP TRIGGER IF EXISTS trg_portal_timelogs_audit ON portal_timelogs;
CREATE TRIGGER trg_portal_timelogs_audit
    AFTER INSERT OR UPDATE OR DELETE ON portal_timelogs
    FOR EACH ROW EXECUTE FUNCTION portal_pm_audit_trigger();

COMMIT;
