-- ==============================================================================
-- Migration: 0003_add_maintenance_routines.sql
-- Description: Automated purge routines for expired OTPs, stale sessions, and jobs
-- ==============================================================================

CREATE OR REPLACE FUNCTION purge_expired_system_records()
RETURNS void AS $$
BEGIN
    DELETE FROM user_otps
    WHERE expires_at < CURRENT_TIMESTAMP - INTERVAL '24 hours'
       OR is_used = TRUE;

    DELETE FROM user_sessions
    WHERE expires_at < CURRENT_TIMESTAMP;

    DELETE FROM system_jobs
    WHERE status IN ('COMPLETED', 'FAILED')
      AND updated_at < CURRENT_TIMESTAMP - INTERVAL '30 days';

    RAISE NOTICE 'Nasven cleanup maintenance completed successfully.';
END;
$$ LANGUAGE plpgsql;
