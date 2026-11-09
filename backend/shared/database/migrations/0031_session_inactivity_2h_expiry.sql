-- ==============================================================================
-- Migration: 0031_session_inactivity_2h_expiry.sql
-- Description: Auth Session Inactivity Expiry (2 Hours Sliding Window)
--   * user_sessions: Add last_active_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
--   * Composite B-Tree index on (user_id, last_active_at DESC)
-- Additive only — no breaking changes. Atomic via BEGIN...COMMIT.
-- ==============================================================================

BEGIN;

ALTER TABLE user_sessions 
    ADD COLUMN IF NOT EXISTS last_active_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP;

CREATE INDEX IF NOT EXISTS idx_sessions_user_last_active 
    ON user_sessions (user_id, last_active_at DESC);

CREATE INDEX IF NOT EXISTS idx_sessions_last_active 
    ON user_sessions (last_active_at DESC);

COMMIT;

