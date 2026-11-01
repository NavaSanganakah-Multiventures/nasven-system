-- ==============================================================================
-- NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
-- Migration 0018: Astrology NASA Module Core Schema
-- Scope: backend/services/core-api/src/modules/astrology (Vedic Jyotish API)
-- Additive-only: CREATE TABLE IF NOT EXISTS / ADD COLUMN IF NOT EXISTS.
-- Ported from NavaSanganakah-Multiventures/astrology-api (Cloudflare D1 SQLite)
-- to the single sovereign PostgreSQL database (nasven_db) per Rule 04.
-- ==============================================================================

-- ----------------------------------------------------------------------------
-- Astrology Subscription Plans (free / pro / enterprise)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS astrology_plans (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(50) NOT NULL UNIQUE,
    dashboard_limit INTEGER NOT NULL,
    api_limit INTEGER NOT NULL,
    price_inr NUMERIC(10, 2) NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO astrology_plans (name, dashboard_limit, api_limit, price_inr) VALUES
    ('free', 100, 50, 0),
    ('pro', 1000, 5000, 999),
    ('enterprise', 100000, 1000000, -1)
ON CONFLICT (name) DO NOTHING;

-- ----------------------------------------------------------------------------
-- Astrology API Users (public API product users; separate from core users)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS astrology_users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(150) NOT NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    plan_type VARCHAR(50) NOT NULL DEFAULT 'free' REFERENCES astrology_plans(name),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ----------------------------------------------------------------------------
-- Astrology API Keys (x-api-key public access)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS astrology_api_keys (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES astrology_users(id) ON DELETE CASCADE,
    api_key TEXT NOT NULL UNIQUE,
    status VARCHAR(20) NOT NULL DEFAULT 'active', -- 'active' | 'revoked'
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ----------------------------------------------------------------------------
-- Monthly Quota Usage Tracking (dashboard + api sources)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS astrology_api_usage (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES astrology_users(id) ON DELETE CASCADE,
    api_key_id UUID REFERENCES astrology_api_keys(id) ON DELETE SET NULL,
    endpoint VARCHAR(255) NOT NULL,
    source VARCHAR(20) NOT NULL, -- 'dashboard' | 'api'
    year_month VARCHAR(7) NOT NULL, -- 'YYYY-MM'
    request_params TEXT,
    ip_address VARCHAR(64),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_astrology_usage_quota
    ON astrology_api_usage (user_id, source, year_month);

-- ----------------------------------------------------------------------------
-- Calculation History (audit log of every calculation response)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS astrology_calculation_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    endpoint VARCHAR(255) NOT NULL,
    request_params TEXT,
    response_data TEXT,
    ip_address VARCHAR(64),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ----------------------------------------------------------------------------
-- Saved Kundlis (per dashboard user)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS astrology_kundlis (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES astrology_users(id) ON DELETE CASCADE,
    name VARCHAR(150) NOT NULL,
    date_of_birth TEXT NOT NULL,
    time_of_birth TEXT NOT NULL,
    latitude DOUBLE PRECISION NOT NULL,
    longitude DOUBLE PRECISION NOT NULL,
    timezone DOUBLE PRECISION NOT NULL,
    chart_data JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_astrology_kundlis_user
    ON astrology_kundlis (user_id, created_at DESC);