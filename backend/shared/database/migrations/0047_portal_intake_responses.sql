-- ==============================================================================
-- NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
-- Migration 0047: Client Portal — Client Intake Submissions (P1)
-- One row per submission; the field schema is code-owned and versioned here.
-- Rule 04 (additive only), Rule 10 (org_id + B-Tree), Rule 16
-- ==============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS portal_intake_responses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    plan_code VARCHAR(30) NOT NULL,               -- 'UDGAM' | 'UDYAM' | 'UTTARAYAN'
    schema_version INTEGER NOT NULL DEFAULT 1,
    project_id UUID REFERENCES portal_projects(id) ON DELETE SET NULL,
    submitted_by UUID REFERENCES users(id) ON DELETE SET NULL,
    payload JSONB NOT NULL,                        -- { "legal_name": "...", ... }
    status VARCHAR(20) NOT NULL DEFAULT 'SUBMITTED', -- 'SUBMITTED' | 'APPROVED' | 'NEEDS_INFO'
    review_note TEXT,
    reviewed_by UUID REFERENCES users(id) ON DELETE SET NULL,
    reviewed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_portal_intake_responses_org_status
    ON portal_intake_responses (org_id, status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_portal_intake_responses_org_plan
    ON portal_intake_responses (org_id, plan_code, created_at DESC);

COMMIT;
