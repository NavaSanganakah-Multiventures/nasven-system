-- =============================================================================
-- Migration: 0090_cowork_connectors.sql
-- Description: Cowork external connectors — per-user OAuth connections
--   (Zoho Books first). Access/refresh tokens are stored ONLY encrypted
--   (CryptoEngine AES-256-GCM, key derived from JWT_ACCESS_SECRET like the
--   SMTP/GitHub patterns). OAuth state codes are stored hashed, single-use,
--   10-minute expiry.
-- =============================================================================

CREATE TABLE IF NOT EXISTS cowork_connections (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    provider VARCHAR(40) NOT NULL
        CHECK (provider IN ('zoho_books')),
    status VARCHAR(20) NOT NULL DEFAULT 'connected'
        CHECK (status IN ('connected', 'disconnected', 'error')),
    access_token_encrypted TEXT,
    refresh_token_encrypted TEXT,
    token_expires_at TIMESTAMPTZ,
    scopes VARCHAR(255),
    external_org_id VARCHAR(120),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_cowork_connections_user_provider UNIQUE (user_id, provider)
);
CREATE INDEX IF NOT EXISTS idx_cowork_connections_user
    ON cowork_connections(user_id, provider);

CREATE TABLE IF NOT EXISTS cowork_oauth_states (
    state_hash VARCHAR(128) PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    provider VARCHAR(40) NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_cowork_oauth_states_expiry
    ON cowork_oauth_states(expires_at);
