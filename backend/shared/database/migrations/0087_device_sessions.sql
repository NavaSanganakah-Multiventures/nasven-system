-- =============================================================================
-- Migration: 0087_device_sessions.sql
-- Description: Device identity for the WhatsApp-style "logged-in devices"
--              experience. The client sends X-Device-Id / X-Client-Platform /
--              X-Device-Name; the API stores them on the session so users can
--              see every device and revoke one remotely.
--
--              device_id is an opaque client-generated identifier, never a
--              credential: it only groups sessions for display and for
--              replacing the previous session when the same device signs in
--              again. All columns are nullable so older clients keep working.
-- =============================================================================

ALTER TABLE user_sessions
    ADD COLUMN IF NOT EXISTS device_id VARCHAR(128),
    ADD COLUMN IF NOT EXISTS device_name VARCHAR(120),
    ADD COLUMN IF NOT EXISTS platform VARCHAR(32);

-- One row per device. Every lookup is an equality on a non-null device_id and
-- this same index backs the ON CONFLICT upsert in insertUserSession(), so a
-- partial unique index does both jobs. CONCURRENTLY is not used because the
-- migration runner wraps each file in a transaction (CONCURRENTLY cannot run
-- inside one) and user_sessions is small.
CREATE UNIQUE INDEX IF NOT EXISTS uq_user_sessions_device
    ON user_sessions (user_id, device_id)
    WHERE device_id IS NOT NULL;
