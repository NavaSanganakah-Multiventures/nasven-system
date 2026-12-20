-- =============================================================================
-- Migration: 0096_cowork_ai_providers.sql
-- Description: Per-user AI provider credentials for Cowork.
--   Users add their own API keys (Sarvam AI, Vertex AI, Oracle Cloud AI,
--   Groq, OpenCode, Gemini) which core-api stores encrypted at rest
--   (CryptoEngine AES-256-GCM, derived from JWT_ACCESS_SECRET) and sends
--   to the LangGraph service per-request over loopback headers. Raw keys
--   are never returned by APIs, logged, or written to checkpoints.
--   One provider per user (unique user_id+provider); at most one default.
-- =============================================================================

CREATE TABLE IF NOT EXISTS cowork_ai_providers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    provider VARCHAR(40) NOT NULL
        CHECK (provider IN ('sarvam', 'vertex', 'oracle', 'groq', 'opencode', 'gemini')),
    api_key_encrypted TEXT NOT NULL,
    model VARCHAR(160) NOT NULL DEFAULT '',
    project VARCHAR(160),
    location VARCHAR(80),
    region VARCHAR(80),
    enabled BOOLEAN NOT NULL DEFAULT TRUE,
    is_default BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_cowork_ai_providers_user_provider UNIQUE (user_id, provider)
);

CREATE INDEX IF NOT EXISTS idx_cowork_ai_providers_user
    ON cowork_ai_providers(user_id, is_default DESC);

-- Database-level single-default guarantee per user.
CREATE UNIQUE INDEX IF NOT EXISTS uq_cowork_ai_providers_one_default
    ON cowork_ai_providers(user_id)
    WHERE is_default = TRUE;

-- Extend the usage ledger with provider management events.
ALTER TABLE cowork_usage_events DROP CONSTRAINT IF EXISTS cowork_usage_events_event_type_check;
ALTER TABLE cowork_usage_events ADD CONSTRAINT cowork_usage_events_event_type_check
    CHECK (event_type IN (
        'conversation_created', 'conversation_deleted',
        'message_sent', 'message_streamed', 'run_failed',
        'schedule_fired', 'schedule_run_now',
        'agent_created', 'skill_created', 'skill_toggled',
        'connector_connected', 'connector_disconnected', 'invoice_listed',
        'ai_provider_saved', 'ai_provider_deleted', 'ai_provider_tested'
    ));
