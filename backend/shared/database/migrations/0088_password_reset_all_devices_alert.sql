-- =============================================================================
-- Migration: 0088_password_reset_all_devices_alert.sql
-- Description: When a password is reset, all previous sessions are revoked.
--              This migration adds the tracking needed to alert the user once
--              (from the reset flow) without a second table:
--
--              1. user_sessions.last_reauthenticated_at — set only by the
--                 explicit re-authentication endpoint, never by ordinary
--                 activity. Step-up checks read this column.
--              2. users.password_changed_at — set by both change-password and
--                 reset-password, so the UI can show "password changed" state.
--              3. users.password_reset_alert_sent_for — remembers the newest
--                 revoked session timestamp already emailed, so the
--                 notification endpoint never sends duplicates.
-- =============================================================================

ALTER TABLE user_sessions
    ADD COLUMN IF NOT EXISTS last_reauthenticated_at TIMESTAMPTZ;

ALTER TABLE users
    ADD COLUMN IF NOT EXISTS password_changed_at TIMESTAMPTZ;

ALTER TABLE users
    ADD COLUMN IF NOT EXISTS password_reset_alert_sent_for TIMESTAMPTZ;
