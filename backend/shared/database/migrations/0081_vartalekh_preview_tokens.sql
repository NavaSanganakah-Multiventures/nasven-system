-- ==============================================================================
-- Migration: 0081_vartalekh_preview_tokens.sql
-- Description: Expiring shareable preview links for unpublished posts.
-- Only the SHA-256 hash of each raw token is stored; a token grants
-- read-only detail access to its one post until expiry/revocation.
-- ==============================================================================

CREATE TABLE IF NOT EXISTS vartalekh_post_preview_tokens (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    post_id UUID NOT NULL REFERENCES vartalekh_posts(id) ON DELETE CASCADE,
    token_hash VARCHAR(128) NOT NULL UNIQUE,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    revoked_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_vartalekh_preview_post_expires
    ON vartalekh_post_preview_tokens (post_id, expires_at);
