-- ==============================================================================
-- Migration: 0023_lock_bootstrap_credentials.sql
-- Description: Lock any account still using the repo-committed bootstrap hash.
--
-- Migrations 0010 and 0014 seed the master superadmin and demo/corporate
-- accounts with a well-known bcrypt hash. Production system script 0006 rotates
-- the master admin password afterwards, but if that script is skipped or fails
-- the known credential can become active again.
--
-- This additive migration is a fail-safe: it locks every account that still
-- uses the committed hash. System script 0008 then rotates the master admin
-- password to a per-VPS random value and stores it only in the VPS .env file.
--
-- NOTE: The TypeScript migration engine wraps each migration file in a single
-- BEGIN...COMMIT transaction. Do not add explicit BEGIN/COMMIT here. If this
-- file is ever applied ad-hoc, use `psql -1 -f` so the lockdown and its
-- verification stay atomic.
-- ==============================================================================

UPDATE users
SET password_hash = 'LOCKED_ACCOUNT_' || gen_random_uuid()::text,
    is_verified = FALSE
WHERE password_hash = '$2b$12$8X5.9nNzjX6Cr4z4iFiGIeMu1/GuPcsDK6fIMDW2RoGiU/Cfua9bO';

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM users
    WHERE password_hash = '$2b$12$8X5.9nNzjX6Cr4z4iFiGIeMu1/GuPcsDK6fIMDW2RoGiU/Cfua9bO'
  ) THEN
    RAISE EXCEPTION 'Bootstrap credential hash is still active after lockdown';
  END IF;
END
$$;
