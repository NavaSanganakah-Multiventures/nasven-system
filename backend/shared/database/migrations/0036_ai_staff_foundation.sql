-- ==============================================================================
-- Migration: 0036_ai_staff_foundation.sql
-- Description: NASVEN AI Staff — Phase 0 foundation (Deep Plan v2)
--   * org_ai_settings      : per-org autonomy ceiling, quiet hours, caps, kill switch
--   * agent_policies       : natural-language derived policy (machine-readable JSONB)
--   * policy_versions      : immutable history of every policy edit
--   * policy_runs          : one row per policy execution attempt
--   * agent_actions        : ledger of every action the AI proposed or performed
--   * action_outcomes      : what actually happened after an action (closed loop)
--   * event_outbox         : reliable internal event bus (proactive triggers)
--   * Non-breaking additive migration, atomic, org-scoped (Rule 04 / Rule 09)
--   * NOTE: 0034 = webhook delivery retries (PR #110), 0035 reserved for payments.
-- ==============================================================================

BEGIN;

-- 1. Per-organization AI autonomy settings -------------------------------------
CREATE TABLE IF NOT EXISTS org_ai_settings (
    org_id UUID PRIMARY KEY REFERENCES organizations(id) ON DELETE CASCADE,
    autonomy_ceiling VARCHAR(16) NOT NULL DEFAULT 'APPROVE', -- SUGGEST | APPROVE | AUTO | FULL
    default_language VARCHAR(8) NOT NULL DEFAULT 'hi',
    quiet_hours_start TIME NOT NULL DEFAULT '21:00',
    quiet_hours_end TIME NOT NULL DEFAULT '09:00',
    max_actions_per_day INTEGER NOT NULL DEFAULT 200,
    max_calls_per_day INTEGER NOT NULL DEFAULT 20,
    monthly_cost_cap_paise BIGINT NOT NULL DEFAULT 100000,
    kill_switch BOOLEAN NOT NULL DEFAULT FALSE,
    updated_by UUID,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 2. Agent policies -------------------------------------------------------------
CREATE TABLE IF NOT EXISTS agent_policies (
    policy_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    name VARCHAR(120) NOT NULL,
    intent_text TEXT NOT NULL,
    policy JSONB NOT NULL,
    autonomy VARCHAR(16) NOT NULL DEFAULT 'APPROVE',
    status VARCHAR(16) NOT NULL DEFAULT 'DRAFT', -- DRAFT | ACTIVE | PAUSED
    trigger_type VARCHAR(16) NOT NULL DEFAULT 'schedule', -- schedule | event | threshold
    next_run_at TIMESTAMPTZ,
    last_run_at TIMESTAMPTZ,
    created_by UUID,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_agent_policies_org_status
    ON agent_policies (org_id, status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_agent_policies_due
    ON agent_policies (status, next_run_at)
    WHERE status = 'ACTIVE';

CREATE INDEX IF NOT EXISTS idx_agent_policies_event
    ON agent_policies (org_id, trigger_type);

-- 3. Immutable policy version history ------------------------------------------
CREATE TABLE IF NOT EXISTS policy_versions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    policy_id UUID NOT NULL REFERENCES agent_policies(policy_id) ON DELETE CASCADE,
    version INTEGER NOT NULL,
    intent_text TEXT NOT NULL,
    policy JSONB NOT NULL,
    changed_by UUID,
    change_reason VARCHAR(255),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_policy_version UNIQUE (policy_id, version)
);

CREATE INDEX IF NOT EXISTS idx_policy_versions_org
    ON policy_versions (org_id, created_at DESC);

-- 4. Policy execution log -------------------------------------------------------
CREATE TABLE IF NOT EXISTS policy_runs (
    run_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    policy_id UUID REFERENCES agent_policies(policy_id) ON DELETE CASCADE,
    status VARCHAR(16) NOT NULL DEFAULT 'PENDING', -- PENDING | RUNNING | DONE | FAILED | BLOCKED
    trigger_source VARCHAR(16) NOT NULL DEFAULT 'MANUAL', -- SCHEDULE | EVENT | THRESHOLD | MANUAL
    affected_count INTEGER NOT NULL DEFAULT 0,
    actioned_count INTEGER NOT NULL DEFAULT 0,
    error TEXT,
    started_at TIMESTAMPTZ,
    finished_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_policy_runs_org
    ON policy_runs (org_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_policy_runs_policy
    ON policy_runs (policy_id, created_at DESC);

-- 5. Action ledger — everything the AI proposed or did --------------------------
CREATE TABLE IF NOT EXISTS agent_actions (
    action_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    policy_id UUID REFERENCES agent_policies(policy_id) ON DELETE SET NULL,
    run_id UUID REFERENCES policy_runs(run_id) ON DELETE SET NULL,
    tool VARCHAR(80) NOT NULL,
    entity_type VARCHAR(40),
    entity_id VARCHAR(80),
    channel VARCHAR(20),
    status VARCHAR(24) NOT NULL DEFAULT 'PENDING_APPROVAL',
    -- PENDING_APPROVAL | SENT | FAILED | SKIPPED | BLOCKED
    autonomy VARCHAR(16),
    cost_paise INTEGER NOT NULL DEFAULT 0,
    payload JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_agent_actions_org
    ON agent_actions (org_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_agent_actions_policy
    ON agent_actions (policy_id, created_at DESC);

-- 6. Closed loop — what happened after an action --------------------------------
CREATE TABLE IF NOT EXISTS action_outcomes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    action_id UUID NOT NULL REFERENCES agent_actions(action_id) ON DELETE CASCADE,
    event VARCHAR(40) NOT NULL, -- payment.received | attendance.resumed | reply.received
    value_paise BIGINT NOT NULL DEFAULT 0,
    attributed BOOLEAN NOT NULL DEFAULT TRUE,
    occurred_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_action_outcomes_action
    ON action_outcomes (action_id, occurred_at DESC);

CREATE INDEX IF NOT EXISTS idx_action_outcomes_org
    ON action_outcomes (org_id, occurred_at DESC);

-- 7. Reliable internal event bus (outbox pattern) -------------------------------
CREATE TABLE IF NOT EXISTS event_outbox (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    event_type VARCHAR(60) NOT NULL,
    entity_type VARCHAR(40),
    entity_id VARCHAR(80),
    payload JSONB NOT NULL DEFAULT '{}'::jsonb,
    status VARCHAR(16) NOT NULL DEFAULT 'PENDING', -- PENDING | RUNNING | DONE | FAILED | DEAD
    attempts INTEGER NOT NULL DEFAULT 0,
    max_attempts INTEGER NOT NULL DEFAULT 5,
    next_retry_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    last_error TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    processed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_event_outbox_pending
    ON event_outbox (status, next_retry_at)
    WHERE status = 'PENDING';

CREATE INDEX IF NOT EXISTS idx_event_outbox_org
    ON event_outbox (org_id, created_at DESC);

COMMIT;
