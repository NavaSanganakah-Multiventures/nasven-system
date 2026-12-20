-- =============================================================================
-- Migration: 0093_cowork_usage_events.sql
-- Description: Cowork usage tracking — append-only per-user event ledger
--   (messages, streams, failures, schedule fires, connector actions) with
--   token/latency accounting. Written best-effort from core-api service
--   paths; never blocks a user request. Powers /cowork/usage/me (own data)
--   and the admin overview.
-- =============================================================================

CREATE TABLE IF NOT EXISTS cowork_usage_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    conversation_id UUID REFERENCES cowork_conversations(id) ON DELETE SET NULL,
    agent_id UUID REFERENCES cowork_agents(id) ON DELETE SET NULL,
    event_type VARCHAR(40) NOT NULL
        CHECK (event_type IN (
            'conversation_created', 'conversation_deleted',
            'message_sent', 'message_streamed', 'run_failed',
            'schedule_fired', 'schedule_run_now',
            'agent_created', 'skill_created', 'skill_toggled',
            'connector_connected', 'connector_disconnected', 'invoice_listed'
        )),
    graph_id VARCHAR(60),
    tokens_in INTEGER,
    tokens_out INTEGER,
    latency_ms INTEGER,
    metadata JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_cowork_usage_user_time
    ON cowork_usage_events(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_cowork_usage_type_time
    ON cowork_usage_events(event_type, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_cowork_usage_graph_time
    ON cowork_usage_events(graph_id, created_at DESC);
