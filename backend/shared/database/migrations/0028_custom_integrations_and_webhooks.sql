-- ==============================================================================
-- Migration: 0028_custom_integrations_and_webhooks.sql
-- Description: Sovereign Custom Integrations Engine (Rule 09.8)
--   * organization_api_keys: Scoped inbound API keys with fine-grained permissions
--   * organization_webhooks: Outbound webhook endpoints with HMAC SHA-256 signing
--   * organization_webhook_logs: Cryptographic delivery audit logs with latency
-- Additive only — no breaking changes. Atomic via migration runner.
-- ==============================================================================

BEGIN;

-- 1. Organization Scoped API Keys
CREATE TABLE IF NOT EXISTS organization_api_keys (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    key_prefix VARCHAR(20) NOT NULL,
    key_hash VARCHAR(64) NOT NULL UNIQUE,
    scopes JSONB NOT NULL DEFAULT '["crm:read", "crm:write", "books:read"]'::jsonb,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    last_used_at TIMESTAMPTZ,
    expires_at TIMESTAMPTZ,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_org_api_keys_org
    ON organization_api_keys (org_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_org_api_keys_hash
    ON organization_api_keys (key_hash);

-- 2. Organization Outbound & Inbound Webhooks
CREATE TABLE IF NOT EXISTS organization_webhooks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    url TEXT NOT NULL,
    secret VARCHAR(64) NOT NULL,
    events JSONB NOT NULL DEFAULT '["invoice.created", "invoice.paid", "contact.created", "deal.won"]'::jsonb,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    incoming_token VARCHAR(64) UNIQUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_org_webhooks_org
    ON organization_webhooks (org_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_org_webhooks_token
    ON organization_webhooks (incoming_token);

-- 3. Webhook Delivery Logs
CREATE TABLE IF NOT EXISTS organization_webhook_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    webhook_id UUID REFERENCES organization_webhooks(id) ON DELETE CASCADE,
    event VARCHAR(60) NOT NULL,
    payload JSONB NOT NULL,
    response_status INTEGER,
    response_body TEXT,
    duration_ms INTEGER,
    is_success BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_webhook_logs_org
    ON organization_webhook_logs (org_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_webhook_logs_webhook
    ON organization_webhook_logs (webhook_id, created_at DESC);

COMMIT;

