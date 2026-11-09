-- ==============================================================================
-- Migration: 0037_ai_staff_approvals.sql
-- Description: NASVEN AI Staff — Phase 1 slice 1: approval inbox
--   * approval_requests : every APPROVE-level action waits here for a human
--   * Non-breaking additive migration, atomic, org-scoped (Rule 04 / Rule 14)
--   * 0035 = reserved for the payment gateway, 0036 = AI Staff foundation
-- ==============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS approval_requests (
    approval_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    policy_id UUID REFERENCES agent_policies(policy_id) ON DELETE CASCADE,
    run_id UUID REFERENCES policy_runs(run_id) ON DELETE SET NULL,
    action_id UUID REFERENCES agent_actions(action_id) ON DELETE SET NULL,
    status VARCHAR(16) NOT NULL DEFAULT 'PENDING', -- PENDING | APPROVED | REJECTED | EXPIRED
    title VARCHAR(160) NOT NULL,
    summary TEXT,
    preview JSONB NOT NULL DEFAULT '{}'::jsonb,
    requested_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expires_at TIMESTAMPTZ NOT NULL DEFAULT (CURRENT_TIMESTAMP + INTERVAL '48 hours'),
    decided_by UUID,
    decided_at TIMESTAMPTZ,
    decision_note VARCHAR(500),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Inbox view: pending items of one org, newest first
CREATE INDEX IF NOT EXISTS idx_approval_requests_inbox
    ON approval_requests (org_id, status, created_at DESC);

-- Expiry sweeper: pending items past their deadline
CREATE INDEX IF NOT EXISTS idx_approval_requests_expiry
    ON approval_requests (status, expires_at)
    WHERE status = 'PENDING';

CREATE INDEX IF NOT EXISTS idx_approval_requests_policy
    ON approval_requests (policy_id, created_at DESC);

COMMIT;
