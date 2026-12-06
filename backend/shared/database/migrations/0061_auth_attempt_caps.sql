-- ==============================================================================
-- NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
-- Migration 0061: Auth attempt caps (Rule 04, additive only)
--
-- Two gaps are closed here:
--   1. Password-reset OTPs had no attempt counter, so a 6-digit code with a
--      15-minute lifetime could be brute-forced without limit. `user_otps`
--      now carries `attempts`; the reset service claims one attempt atomically
--      and burns the code after MAX attempts.
--   2. The login/2FA rate limiter lived in a process-local Map, so a restart
--      or a second instance forgot every lockout. `login_attempts` makes the
--      lockout durable and shared.
--
-- Forward-only and additive: no existing row or column is changed or dropped.
-- ==============================================================================

ALTER TABLE user_otps
    ADD COLUMN IF NOT EXISTS attempts INTEGER NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS login_attempts (
    identifier VARCHAR(255) PRIMARY KEY,
    failed_attempts INTEGER NOT NULL DEFAULT 0,
    locked_until TIMESTAMPTZ,
    last_attempt_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_login_attempts_last_attempt
    ON login_attempts (last_attempt_at);
