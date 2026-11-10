-- ==============================================================================
-- Migration: 0041_security_review_hardening.sql
-- Description: Fixes from the security review of fe7e569 (PR #134)
--   * user_otps.attempts / last_attempt_at : bounded OTP guessing  (C1)
--   * auth_rate_limits                     : DB-backed rate limiting (M4)
--   * user_sessions.previous_refresh_token_hash : refresh rotation +
--                                            replay detection        (M7)
-- Additive, idempotent, atomic.
-- ==============================================================================

BEGIN;

-- C1: OTP verification attempts are counted on the row so a code is burned
-- after 5 misses instead of allowing unlimited guesses.
ALTER TABLE user_otps
    ADD COLUMN IF NOT EXISTS attempts INTEGER NOT NULL DEFAULT 0;

ALTER TABLE user_otps
    ADD COLUMN IF NOT EXISTS last_attempt_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_user_otps_identifier_purpose_active
    ON user_otps (identifier, purpose, is_used, expires_at);

-- M4: shared, restart-safe brute-force counters. One row per key
-- (id:<email>, ip:<addr>, pair:<ip>|<email>, forgot:<email>, reset:<email>).
CREATE TABLE IF NOT EXISTS auth_rate_limits (
    key VARCHAR(200) PRIMARY KEY,
    attempt_count INTEGER NOT NULL DEFAULT 0,
    window_started_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    locked_until TIMESTAMPTZ,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_auth_rate_limits_locked_until
    ON auth_rate_limits (locked_until);

CREATE INDEX IF NOT EXISTS idx_auth_rate_limits_window
    ON auth_rate_limits (window_started_at);

-- M7: the hash of the token that was rotated away, so a replayed refresh token
-- can be detected and the whole session revoked.
ALTER TABLE user_sessions
    ADD COLUMN IF NOT EXISTS previous_refresh_token_hash VARCHAR(128);

CREATE INDEX IF NOT EXISTS idx_user_sessions_previous_refresh_hash
    ON user_sessions (previous_refresh_token_hash);

COMMIT;
