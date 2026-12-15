-- =============================================================================
-- Migration: 0086_session_policy_cleanup.sql
-- Description: Align the session purge routine with the configurable session
--              policy. Previously the routine deleted every session inactive for
--              more than 2 hours, which silently overrode JWT_REFRESH_EXPIRES_IN
--              and logged users out nightly even when the API would have kept
--              the session alive. The sliding `expires_at` column is now the
--              single source of truth: touchUserSession() extends it on activity
--              using sessionPolicy.refreshMs, and this routine only removes rows
--              that have actually expired.
-- =============================================================================

CREATE OR REPLACE FUNCTION purge_expired_system_records()
RETURNS void AS $$
BEGIN
    -- 1. Delete expired and consumed OTPs older than 24 hours
    DELETE FROM user_otps
    WHERE expires_at < CURRENT_TIMESTAMP - INTERVAL '24 hours'
       OR is_used = TRUE;

    -- 2. Delete expired user refresh sessions. Inactivity is already enforced
    --    by the application (sessionPolicy.idleMs) and by the sliding
    --    expires_at value, so no fixed-hour interval belongs here.
    DELETE FROM user_sessions
    WHERE expires_at < CURRENT_TIMESTAMP;

    -- 3. Delete completed background jobs older than 30 days to save quota
    DELETE FROM system_jobs
    WHERE status IN ('COMPLETED', 'FAILED')
      AND updated_at < CURRENT_TIMESTAMP - INTERVAL '30 days';

    -- 4. Delete stale brute-force counters (lockout over, quiet for a day)
    DELETE FROM login_attempts
    WHERE last_attempt_at < CURRENT_TIMESTAMP - INTERVAL '1 day'
      AND (locked_until IS NULL OR locked_until < CURRENT_TIMESTAMP);

    RAISE NOTICE 'Nasven cleanup maintenance completed successfully.';
END;
$$ LANGUAGE plpgsql;
