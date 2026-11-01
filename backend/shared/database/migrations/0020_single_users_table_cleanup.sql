-- ==============================================================================
-- NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
-- Migration 0020: Single Universal Users Table Harmonization
-- Enforces Rule 02.5: All user accounts reside strictly in `users`.
-- Drops obsolete `astrology_users` and binds all domain tables directly to `users(id)`.
-- ==============================================================================

-- 1. Ensure any users in astrology_users are consolidated into users table
INSERT INTO users (id, email, password_hash, full_name, is_verified)
SELECT a.id, LOWER(a.email), a.password_hash, a.name, TRUE
FROM astrology_users a
WHERE NOT EXISTS (
  SELECT 1 FROM users u WHERE LOWER(u.email) = LOWER(a.email) OR u.id = a.id
)
ON CONFLICT (email) DO NOTHING;

-- 2. Add plan_type column to astrology_api_keys and migrate plan data
ALTER TABLE astrology_api_keys
  ADD COLUMN IF NOT EXISTS plan_type VARCHAR(50) NOT NULL DEFAULT 'free' REFERENCES astrology_plans(name);

UPDATE astrology_api_keys k
SET plan_type = COALESCE(u.plan_type, 'free')
FROM astrology_users u
WHERE k.user_id = u.id;

-- 3. Switch all domain foreign keys to master users(id) directly
ALTER TABLE astrology_api_keys
  DROP CONSTRAINT IF EXISTS astrology_api_keys_user_id_fkey,
  ADD CONSTRAINT astrology_api_keys_user_id_fkey
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;

ALTER TABLE astrology_api_usage
  DROP CONSTRAINT IF EXISTS astrology_api_usage_user_id_fkey,
  ADD CONSTRAINT astrology_api_usage_user_id_fkey
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;

ALTER TABLE astrology_kundlis
  DROP CONSTRAINT IF EXISTS astrology_kundlis_user_id_fkey,
  ADD CONSTRAINT astrology_kundlis_user_id_fkey
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;

-- 4. Drop obsolete separate user table permanently
DROP TABLE IF EXISTS astrology_users CASCADE;

-- 5. Guarantee default active API key for all users
INSERT INTO astrology_api_keys (user_id, api_key, status, plan_type)
SELECT u.id, 'sk_live_' || replace(gen_random_uuid()::text, '-', '') || substr(md5(random()::text), 1, 16), 'active', 'free'
FROM users u
WHERE NOT EXISTS (
  SELECT 1 FROM astrology_api_keys k WHERE k.user_id = u.id AND k.status = 'active'
);
