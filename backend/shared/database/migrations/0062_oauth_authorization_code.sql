-- ==============================================================================
-- NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
-- Migration 0062: OAuth 2.0 authorization-code clients and grants (additive)
--
-- NASVEN acts as the identity provider for its own apps. A client application
-- registers a client_id and one or more exact redirect URIs; the browser is
-- sent to /api/v1/oauth/authorize, which returns a short-lived, single-use
-- code, and the client exchanges that code at /api/v1/oauth/token.
--
-- Only SHA-256 digests are stored for client secrets and authorization codes,
-- mirroring user_otps and user_sessions. Codes are single-use and expire in
-- five minutes.
--
-- Forward-only and additive: no existing row or column is changed or dropped.
-- ==============================================================================

CREATE TABLE IF NOT EXISTS oauth_clients (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    client_id VARCHAR(80) NOT NULL UNIQUE,
    -- NULL for public clients (browser/mobile), which must use PKCE.
    client_secret_hash VARCHAR(128),
    name VARCHAR(120) NOT NULL,
    redirect_uris TEXT[] NOT NULL,
    is_public BOOLEAN NOT NULL DEFAULT FALSE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS oauth_authorization_codes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code_hash VARCHAR(128) NOT NULL UNIQUE,
    client_id VARCHAR(80) NOT NULL REFERENCES oauth_clients(client_id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    redirect_uri TEXT NOT NULL,
    scope TEXT NOT NULL DEFAULT 'profile email',
    code_challenge VARCHAR(128),
    code_challenge_method VARCHAR(10),
    expires_at TIMESTAMPTZ NOT NULL,
    consumed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_oauth_codes_client
    ON oauth_authorization_codes (client_id);

CREATE INDEX IF NOT EXISTS idx_oauth_codes_expiry
    ON oauth_authorization_codes (expires_at);
