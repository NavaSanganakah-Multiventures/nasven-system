-- =============================================================================
-- Migration: 0104_cowork_approvals.sql
-- Description: Human-in-the-loop approvals for Cowork connector WRITE
--   actions (user Allow/Deny in UI before any edit executes), plus the
--   matching usage-ledger event types. Pending requests expire in 15 min;
--   only an explicitly Allowed request can execute, exactly once.
-- =============================================================================

CREATE TABLE IF NOT EXISTS cowork_approvals (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    provider VARCHAR(40) NOT NULL,
    action VARCHAR(60) NOT NULL,
    payload JSONB NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'allowed', 'denied', 'executed', 'expired')),
    result_message TEXT,
    expires_at TIMESTAMPTZ NOT NULL DEFAULT (CURRENT_TIMESTAMP + INTERVAL '15 minutes'),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    decided_at TIMESTAMPTZ,
    executed_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_cowork_approvals_user_status
    ON cowork_approvals(user_id, status, created_at DESC);

ALTER TABLE cowork_usage_events DROP CONSTRAINT IF EXISTS cowork_usage_events_event_type_check;
ALTER TABLE cowork_usage_events ADD CONSTRAINT cowork_usage_events_event_type_check
    CHECK (event_type IN (
        'conversation_created', 'conversation_deleted',
        'message_sent', 'message_streamed', 'run_failed',
        'schedule_fired', 'schedule_run_now',
        'agent_created', 'skill_created', 'skill_toggled',
        'connector_connected', 'connector_disconnected', 'connector_org_saved', 'invoice_listed',
        'connector_write_requested', 'connector_write_allowed', 'connector_write_denied', 'connector_write_executed',
        'ai_provider_saved', 'ai_provider_deleted', 'ai_provider_tested',
        'integration_tested', 'document_attached'
    ));
