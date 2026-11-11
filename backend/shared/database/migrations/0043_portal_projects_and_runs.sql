-- ==============================================================================
-- NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
-- Migration 0043: Client Portal — Projects, Runs & Audit Log
-- One-job project creation (Cloudflare Pages / NASVEN VPS) and its paper trail
-- Rule 04 (additive only), Rule 10 (org_id + B-Tree), Rule 15 (observability), Rule 16
-- ==============================================================================

BEGIN;

-- 1. A client project: one repo, one hosting target, one domain
CREATE TABLE IF NOT EXISTS portal_projects (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    name VARCHAR(150) NOT NULL,
    target_type VARCHAR(50) NOT NULL, -- 'cloudflare_pages' | 'nasven_vps'
    repo_full_name VARCHAR(255) NOT NULL,
    hosting_ref VARCHAR(255),
    db_ref VARCHAR(255),
    domain VARCHAR(255) NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'INITIALIZING',
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_portal_projects_org_created
    ON portal_projects (org_id, created_at DESC);

-- One live project per (org, domain): a second deploy to the same domain is a
-- redeploy of that project, not a new one.
CREATE UNIQUE INDEX IF NOT EXISTS uq_portal_projects_org_domain
    ON portal_projects (org_id, domain);

-- 2. Every deploy / migrate / backup job, with its outcome
CREATE TABLE IF NOT EXISTS portal_runs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    project_id UUID NOT NULL REFERENCES portal_projects(id) ON DELETE CASCADE,
    kind VARCHAR(50) NOT NULL, -- 'DEPLOY' | 'MIGRATE' | 'BACKUP'
    status VARCHAR(30) NOT NULL DEFAULT 'PENDING', -- PENDING | RUNNING | COMPLETED | FAILED
    started_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    finished_at TIMESTAMPTZ,
    log_ref TEXT,
    error TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_portal_runs_org_project
    ON portal_runs (org_id, project_id, created_at DESC);

-- The console lists "what is running right now" first: partial index keeps it cheap.
CREATE INDEX IF NOT EXISTS idx_portal_runs_pending
    ON portal_runs (org_id, created_at DESC)
    WHERE status IN ('PENDING', 'RUNNING');

-- 3. Append-only audit trail for every human and agent action (Rule 16 §6)
CREATE TABLE IF NOT EXISTS portal_audit_log (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    actor VARCHAR(150) NOT NULL,
    actor_type VARCHAR(20) NOT NULL, -- 'HUMAN' | 'AGENT'
    action VARCHAR(100) NOT NULL,
    target VARCHAR(150) NOT NULL,
    meta_jsonb JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_portal_audit_org_created
    ON portal_audit_log (org_id, created_at DESC);

COMMIT;
