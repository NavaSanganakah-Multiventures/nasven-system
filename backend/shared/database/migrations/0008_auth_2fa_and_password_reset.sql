-- ==============================================================================
-- NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
-- Migration 0008: Two-Factor Authentication (2FA) & Password Reset Engine
-- Support for Email OTP 2FA and TOTP Authenticator Apps (Google Auth / Authy)
-- ==============================================================================

-- 1. Add Two-Factor Authentication columns to users table
ALTER TABLE users ADD COLUMN IF NOT EXISTS is_two_factor_enabled BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS two_factor_method VARCHAR(20) DEFAULT 'EMAIL_OTP'; -- 'EMAIL_OTP', 'TOTP'
ALTER TABLE users ADD COLUMN IF NOT EXISTS two_factor_secret VARCHAR(255); -- Encrypted TOTP secret / recovery key
ALTER TABLE users ADD COLUMN IF NOT EXISTS last_password_reset_at TIMESTAMPTZ;

-- 2. Indexes for fast OTP and session lookups
CREATE INDEX IF NOT EXISTS idx_users_2fa_enabled ON users(is_two_factor_enabled);
CREATE INDEX IF NOT EXISTS idx_user_otps_purpose_active ON user_otps(identifier, purpose, is_used, expires_at);
