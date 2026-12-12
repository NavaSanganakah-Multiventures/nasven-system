-- ==============================================================================
-- NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
-- Migration 0073: VartaLekh Core (vartalekh.in publishing platform)
--
-- Fresh-start Neon PostgreSQL schema for the VartaLekh editorial platform,
-- rebuilt on the central NASVEN identity: every author/admin below is a
-- central `users` row (UUID id, migration 0001) — no local accounts, no OTP
-- tables, no D1/SQLite shapes. Column names and status values mirror the
-- legacy VartaLekh D1 schema (api/src/migrations/0001_initial_schema.ts in
-- the source website) so the frontend contracts stay familiar:
--   posts.status          'Draft' | 'Pending Review' | 'Published'
--   profiles.role         'Admin' | 'Editor' | 'Author' | 'Artist' | 'Subscriber'
--                         (record only —
--                         authorization always comes from the central token)
--   applications.status   'pending' | 'approved' | 'rejected'
--
-- Forward-only and additive (Rule 04): CREATE ... IF NOT EXISTS tables,
-- CREATE INDEX IF NOT EXISTS, seeded rows via ON CONFLICT DO NOTHING.
-- No BEGIN/COMMIT inside (the migration runner owns the transaction).
-- ==============================================================================

-- ---------------------------------------------------------------- categories
CREATE TABLE IF NOT EXISTS vartalekh_categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(160) NOT NULL,
    slug VARCHAR(120) NOT NULL UNIQUE,
    description TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- --------------------------------------------------------------------- posts
CREATE TABLE IF NOT EXISTS vartalekh_posts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    author_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    category_id UUID REFERENCES vartalekh_categories(id) ON DELETE SET NULL,
    title TEXT NOT NULL,
    slug VARCHAR(220) NOT NULL UNIQUE,
    content TEXT NOT NULL DEFAULT '',
    excerpt TEXT,
    cover_image_url TEXT,
    status VARCHAR(30) NOT NULL DEFAULT 'Pending Review'
        CHECK (status IN ('Draft', 'Pending Review', 'Published')),
    visibility VARCHAR(20) NOT NULL DEFAULT 'public'
        CHECK (visibility IN ('public', 'private')),
    published_at TIMESTAMPTZ,
    seo_score INTEGER,
    meta_data TEXT,
    faqs TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_vartalekh_posts_status_published
    ON vartalekh_posts (status, published_at DESC);
CREATE INDEX IF NOT EXISTS idx_vartalekh_posts_author
    ON vartalekh_posts (author_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_vartalekh_posts_category
    ON vartalekh_posts (category_id);
CREATE INDEX IF NOT EXISTS idx_vartalekh_posts_updated
    ON vartalekh_posts (updated_at DESC);

-- ----------------------------------------------------------------- settings
-- Single-row table (source issue: exactly one Settings row exists).
CREATE TABLE IF NOT EXISTS vartalekh_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    site_title VARCHAR(160),
    site_description TEXT,
    site_logo TEXT,
    contact_email VARCHAR(255),
    social_links TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ---------------------------------------------------------------- navigation
CREATE TABLE IF NOT EXISTS vartalekh_navigation (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    label VARCHAR(120) NOT NULL,
    url TEXT NOT NULL,
    priority INTEGER NOT NULL DEFAULT 0,
    location VARCHAR(40) NOT NULL DEFAULT 'header',
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_vartalekh_navigation_location_priority
    ON vartalekh_navigation (location, priority);

-- -------------------------------------------------------- author profiles
-- One VartaLekh profile per central user. `role` here is a display/record
-- field only; authorization is decided by the central token
-- (isSuperAdmin) plus ownership (author_id === token userId).
CREATE TABLE IF NOT EXISTS vartalekh_author_profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    username VARCHAR(60) UNIQUE,
    bio TEXT,
    role VARCHAR(20) NOT NULL DEFAULT 'Author'
        CHECK (role IN ('Admin', 'Editor', 'Author', 'Artist', 'Subscriber')),
    artist_status VARCHAR(20),
    account_status VARCHAR(20) NOT NULL DEFAULT 'active',
    violation_count INTEGER NOT NULL DEFAULT 0,
    artist_verified_at TIMESTAMPTZ,
    artist_verified_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ------------------------------------------------------ artist applications
CREATE TABLE IF NOT EXISTS vartalekh_artist_applications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    bio TEXT,
    portfolio_links TEXT,
    categories TEXT,
    status VARCHAR(20) NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'approved', 'rejected')),
    admin_note TEXT,
    reviewed_by UUID REFERENCES users(id) ON DELETE SET NULL,
    reviewed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_vartalekh_artist_applications_status
    ON vartalekh_artist_applications (status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_vartalekh_artist_applications_user
    ON vartalekh_artist_applications (user_id, created_at DESC);

-- ------------------------------------------------------------ system logs
CREATE TABLE IF NOT EXISTS vartalekh_system_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    level VARCHAR(20) NOT NULL,
    context VARCHAR(120),
    message TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_vartalekh_system_logs_created
    ON vartalekh_system_logs (created_at DESC);

-- ------------------------------------------------------ moderation logs
CREATE TABLE IF NOT EXISTS vartalekh_post_moderation_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    post_title TEXT,
    verdict TEXT,
    categories TEXT,
    reason TEXT,
    confidence DOUBLE PRECISION,
    content_hash TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_vartalekh_moderation_logs_created
    ON vartalekh_post_moderation_logs (created_at DESC);

-- ---------------------------------------------------------- ad impressions
CREATE TABLE IF NOT EXISTS vartalekh_ad_impressions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    post_id UUID REFERENCES vartalekh_posts(id) ON DELETE CASCADE,
    ad_slot VARCHAR(80),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_vartalekh_ad_impressions_post
    ON vartalekh_ad_impressions (post_id, created_at DESC);

-- ------------------------------------------------------- writer earnings
CREATE TABLE IF NOT EXISTS vartalekh_writer_earnings_ledger (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    writer_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    post_id UUID REFERENCES vartalekh_posts(id) ON DELETE SET NULL,
    amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
    status VARCHAR(20) NOT NULL DEFAULT 'pending',
    description TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_vartalekh_writer_earnings_writer
    ON vartalekh_writer_earnings_ledger (writer_id, status);

-- --------------------------------------------------------- payout requests
CREATE TABLE IF NOT EXISTS vartalekh_payout_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    writer_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
    status VARCHAR(20) NOT NULL DEFAULT 'pending',
    method_details TEXT,
    reviewed_by UUID REFERENCES users(id) ON DELETE SET NULL,
    reviewed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_vartalekh_payout_requests_writer
    ON vartalekh_payout_requests (writer_id, created_at DESC);

-- =============================================================================
-- Seeds (exact legacy category names/slugs from source 0001; fixed UUIDs so
-- re-runs are harmless no-ops).
-- =============================================================================
INSERT INTO vartalekh_categories (id, name, slug) VALUES
  ('a0000000-0000-4000-8000-000000000001', 'Education', 'education'),
  ('a0000000-0000-4000-8000-000000000002', 'General Knowledge (GK)', 'gk'),
  ('a0000000-0000-4000-8000-000000000003', 'Current Affairs', 'current-affairs'),
  ('a0000000-0000-4000-8000-000000000004', 'Astrology (Jyotish)', 'astrology'),
  ('a0000000-0000-4000-8000-000000000005', 'Modern Education', 'modern-education'),
  ('a0000000-0000-4000-8000-000000000006', 'Quotes (Suvichar)', 'quotes'),
  ('a0000000-0000-4000-8000-000000000007', 'Ayurveda', 'ayurveda'),
  ('a0000000-0000-4000-8000-000000000008', 'Recipes', 'recipes')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO vartalekh_settings (id, site_title, site_description)
VALUES (
  'a0000000-0000-4000-8000-000000000010',
  'VartaLekh',
  'Premium Publishing Platform'
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO vartalekh_navigation (id, label, url, priority, location)
VALUES (
  'a0000000-0000-4000-8000-000000000020',
  'Home',
  '/',
  1,
  'header'
)
ON CONFLICT (id) DO NOTHING;

-- =============================================================================
-- OIDC client (0070 pattern): first-party public PKCE client for the
-- vartalekh.in frontend. Central OIDC login only — no local JWT/OTP here.
-- =============================================================================
INSERT INTO oauth_clients (client_id, client_secret_hash, name, redirect_uris, is_public, is_active)
VALUES (
  'nasven_vartalekh_web',
  NULL,
  'NASVEN VartaLekh Web',
  ARRAY[
    'https://vartalekh.in/auth/callback',
    'https://www.vartalekh.in/auth/callback',
    'http://localhost:3112/auth/callback',
    'http://127.0.0.1:3112/auth/callback'
  ],
  TRUE,
  TRUE
)
ON CONFLICT (client_id) DO NOTHING;
