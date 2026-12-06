-- ==============================================================================
-- NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
-- PostgreSQL Maintenance & Automated Cleanup Routine
-- Purges expired OTPs, stale user sessions, and 30-day completed jobs
-- ==============================================================================

CREATE OR REPLACE FUNCTION purge_expired_system_records()
RETURNS void AS $$
BEGIN
    -- 1. Delete expired and consumed OTPs older than 24 hours
    DELETE FROM user_otps
    WHERE expires_at < CURRENT_TIMESTAMP - INTERVAL '24 hours'
       OR is_used = TRUE;

    -- 2. Delete expired user refresh sessions (or inactive for > 2 hours)
    DELETE FROM user_sessions
    WHERE expires_at < CURRENT_TIMESTAMP
       OR last_active_at < CURRENT_TIMESTAMP - INTERVAL '2 hours';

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

-- To execute manually or via pg_cron / Linux VPS cron:
-- SELECT purge_expired_system_records();
