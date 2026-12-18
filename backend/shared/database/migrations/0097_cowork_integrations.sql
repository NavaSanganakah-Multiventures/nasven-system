-- =============================================================================
-- Migration: 0097_cowork_integrations.sql
-- Description: NASVEN Cowork - MCP servers + custom API connectors so users can
--   attach documents from MCP tools, custom HTTP APIs, URLs and Zoho into
--   knowledge bases. Secrets stay encrypted; only the core-api talks to them.
-- =============================================================================

CREATE TABLE IF NOT EXISTS cowork_mcp_servers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name VARCHAR(120) NOT NULL,
    transport VARCHAR(16) NOT NULL DEFAULT 'http'
        CHECK (transport IN ('http', 'sse')),
    url VARCHAR(500) NOT NULL,
    auth_header_name VARCHAR(80),
    auth_value_encrypted TEXT,
    enabled BOOLEAN NOT NULL DEFAULT TRUE,
    last_status VARCHAR(20),
    last_checked_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (user_id, name)
);
CREATE INDEX IF NOT EXISTS idx_cowork_mcp_user
    ON cowork_mcp_servers(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS cowork_custom_apis (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name VARCHAR(120) NOT NULL,
    base_url VARCHAR(500) NOT NULL,
    http_method VARCHAR(8) NOT NULL DEFAULT 'GET'
        CHECK (http_method IN ('GET', 'POST')),
    auth_type VARCHAR(16) NOT NULL DEFAULT 'none'
        CHECK (auth_type IN ('none', 'bearer', 'header', 'query')),
    auth_key_name VARCHAR(80),
    auth_value_encrypted TEXT,
    documents_path VARCHAR(200) NOT NULL DEFAULT 'documents',
    enabled BOOLEAN NOT NULL DEFAULT TRUE,
    last_status VARCHAR(20),
    last_checked_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (user_id, name)
);
CREATE INDEX IF NOT EXISTS idx_cowork_custom_api_user
    ON cowork_custom_apis(user_id, created_at DESC);

-- Document provenance: manual text, URL, custom API, MCP tool or Zoho record.
ALTER TABLE cowork_kb_documents
    ADD COLUMN IF NOT EXISTS source VARCHAR(24) NOT NULL DEFAULT 'manual';
ALTER TABLE cowork_kb_documents
    ADD COLUMN IF NOT EXISTS source_ref VARCHAR(500);

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'cowork_kb_documents_source_check'
    ) THEN
        ALTER TABLE cowork_kb_documents
            ADD CONSTRAINT cowork_kb_documents_source_check
            CHECK (source IN ('manual', 'url', 'custom_api', 'mcp', 'zoho'));
    END IF;
END $$;

-- Extend the usage ledger with integration + document-attach events.
ALTER TABLE cowork_usage_events DROP CONSTRAINT IF EXISTS cowork_usage_events_event_type_check;
ALTER TABLE cowork_usage_events ADD CONSTRAINT cowork_usage_events_event_type_check
    CHECK (event_type IN (
        'conversation_created', 'conversation_deleted',
        'message_sent', 'message_streamed', 'run_failed',
        'schedule_fired', 'schedule_run_now',
        'agent_created', 'skill_created', 'skill_toggled',
        'connector_connected', 'connector_disconnected', 'invoice_listed',
        'ai_provider_saved', 'ai_provider_deleted', 'ai_provider_tested',
        'integration_tested', 'document_attached'
    ));
