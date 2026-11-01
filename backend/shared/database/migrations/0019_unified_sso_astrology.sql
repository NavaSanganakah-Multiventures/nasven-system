-- ==============================================================================
-- NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
-- Migration 0019: Unified Single Sign-On (SSO) & Astrology Account Harmonization
-- Additive-only: Updates foreign keys to ON UPDATE CASCADE, harmonizes user IDs,
-- and seeds astrology access for all existing core users.
-- ==============================================================================

-- 1. Ensure astrology foreign keys support ON UPDATE CASCADE
ALTER TABLE astrology_api_keys
  DROP CONSTRAINT IF EXISTS astrology_api_keys_user_id_fkey,
  ADD CONSTRAINT astrology_api_keys_user_id_fkey
    FOREIGN KEY (user_id) REFERENCES astrology_users(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE astrology_api_usage
  DROP CONSTRAINT IF EXISTS astrology_api_usage_user_id_fkey,
  ADD CONSTRAINT astrology_api_usage_user_id_fkey
    FOREIGN KEY (user_id) REFERENCES astrology_users(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE astrology_kundlis
  DROP CONSTRAINT IF EXISTS astrology_kundlis_user_id_fkey,
  ADD CONSTRAINT astrology_kundlis_user_id_fkey
    FOREIGN KEY (user_id) REFERENCES astrology_users(id) ON UPDATE CASCADE ON DELETE CASCADE;

-- 2. Harmonize existing astrology_users IDs with master users.id where email matches
UPDATE astrology_users a
SET id = u.id
FROM users u
WHERE LOWER(a.email) = LOWER(u.email)
  AND a.id <> u.id;

-- 3. JIT-seed astrology_users for any core users currently missing in astrology_users
INSERT INTO astrology_users (id, name, email, password_hash, plan_type)
SELECT u.id, u.full_name, LOWER(u.email), u.password_hash, 'free'
FROM users u
WHERE NOT EXISTS (
  SELECT 1 FROM astrology_users a WHERE a.id = u.id OR LOWER(a.email) = LOWER(u.email)
)
ON CONFLICT (email) DO NOTHING;

-- 4. Ensure an active API key for all astrology users
INSERT INTO astrology_api_keys (user_id, api_key, status)
SELECT a.id, 'sk_live_' || replace(gen_random_uuid()::text, '-', '') || substr(md5(random()::text), 1, 16), 'active'
FROM astrology_users a
WHERE NOT EXISTS (
  SELECT 1 FROM astrology_api_keys k WHERE k.user_id = a.id AND k.status = 'active'
);
