-- =============================================================================
-- Migration: 0101_cowork_mcp_oauth.sql
-- Description: Per-server MCP OAuth 2.1 state on cowork_mcp_servers —
--   client registration (static or dynamic), PKCE verifier, and encrypted
--   access/refresh tokens so OAuth-protected MCP servers (Zoho Projects
--   direct, AWS managed) work through the core-api MCP client.
-- =============================================================================

ALTER TABLE cowork_mcp_servers
    ADD COLUMN IF NOT EXISTS oauth_client_id VARCHAR(200),
    ADD COLUMN IF NOT EXISTS oauth_client_secret_encrypted TEXT,
    ADD COLUMN IF NOT EXISTS oauth_access_token_encrypted TEXT,
    ADD COLUMN IF NOT EXISTS oauth_refresh_token_encrypted TEXT,
    ADD COLUMN IF NOT EXISTS oauth_expires_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS oauth_token_endpoint VARCHAR(500),
    ADD COLUMN IF NOT EXISTS oauth_scope TEXT,
    ADD COLUMN IF NOT EXISTS oauth_pkce_verifier_encrypted TEXT;
