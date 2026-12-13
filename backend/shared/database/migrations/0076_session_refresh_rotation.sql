-- ==============================================================================
-- Migration: 0076_session_refresh_rotation.sql
-- Description: Refresh-token rotation support + OAuth client binding for
--   user_sessions (security audit 2026-12-13). Additive only.
--   previous_refresh_token_hash: last rotated-out refresh hash, accepted only
--     inside a short grace window (concurrent-tab refresh races).
--   refresh_rotated_at: when the current refresh hash was issued.
--   client_id: OAuth client a session was issued to (null = password login);
--     OAuth refresh grants must present the same client.
-- ==============================================================================

ALTER TABLE user_sessions ADD COLUMN IF NOT EXISTS previous_refresh_token_hash VARCHAR(128);
ALTER TABLE user_sessions ADD COLUMN IF NOT EXISTS refresh_rotated_at TIMESTAMPTZ;
ALTER TABLE user_sessions ADD COLUMN IF NOT EXISTS client_id VARCHAR(128);
