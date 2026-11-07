-- ==============================================================================
-- Migration: 0029_vedic_enterprise_operating_system.sql
-- Description: Navasanganakah Vedic Enterprise Operating System (V-OS) Engine
--   * organization_vastu_zones: Spatial workplace layout & element mapping
--   * user_triguna_profiles: Samkhya Tri-Guna psychometric performance scoring
--   * enterprise_muhurta_logs: Kaal-Jnana astronomical timing & Shubh Muhurta logs
-- Additive only — no breaking changes. Atomic via migration runner.
-- ==============================================================================

BEGIN;

-- 1. Spatial Vastu Zones & Workplace Element Relational Mapping
CREATE TABLE IF NOT EXISTS organization_vastu_zones (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    direction VARCHAR(30) NOT NULL, -- ISHANYA, PURVA, AGNEYA, DAKSHIN, NAIRRITYA, PASHCHIM, VAYAVYA, UTTAR, BRAHMASTHAN
    element VARCHAR(20) NOT NULL,   -- WATER, FIRE, EARTH, AIR, ETHER
    primary_activity VARCHAR(100) NOT NULL, -- ACCOUNTS_CASH, SALES, EXECUTIVE, AUDIT, SERVERS
    occupants_count INTEGER NOT NULL DEFAULT 0,
    energy_score INTEGER NOT NULL DEFAULT 100,
    remediation_notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_vastu_zones_org
    ON organization_vastu_zones (org_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_vastu_zones_direction
    ON organization_vastu_zones (org_id, direction);

-- 2. Samkhya Tri-Guna Psychometric Profiling Engine
CREATE TABLE IF NOT EXISTS user_triguna_profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    sattva_score NUMERIC(5,2) NOT NULL DEFAULT 33.33,
    rajas_score NUMERIC(5,2) NOT NULL DEFAULT 33.33,
    tamas_score NUMERIC(5,2) NOT NULL DEFAULT 33.34,
    dominant_guna VARCHAR(20) NOT NULL DEFAULT 'SATTVA', -- SATTVA, RAJAS, TAMAS
    responsiveness_velocity_ms INTEGER DEFAULT 0,
    audit_accuracy_rate NUMERIC(5,2) DEFAULT 100.00,
    task_completion_rate NUMERIC(5,2) DEFAULT 100.00,
    sample_count INTEGER NOT NULL DEFAULT 1,
    last_evaluated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_user_triguna_org UNIQUE (org_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_triguna_profiles_org
    ON user_triguna_profiles (org_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_triguna_dominant
    ON user_triguna_profiles (org_id, dominant_guna);

-- 3. Kaal-Jnana & Enterprise Muhurta Audit Logs
CREATE TABLE IF NOT EXISTS enterprise_muhurta_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    action_type VARCHAR(50) NOT NULL, -- INVOICE_ISSUED, DEAL_WON, BATCH_VIDYARAMBHA, CONTRACT_SIGNED
    reference_id VARCHAR(100),
    choghadiya VARCHAR(30) NOT NULL,  -- AMRIT, SHUBH, LABH, CHAR, ROG, KAAL, UDVEG
    tithi VARCHAR(40),
    nakshatra VARCHAR(40),
    hora_lord VARCHAR(30) NOT NULL,   -- SURYA, CHANDRA, MANGAL, BUDHA, GURU, SHUKRA, SHANI
    is_auspicious BOOLEAN NOT NULL DEFAULT TRUE,
    calculated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_muhurta_logs_org
    ON enterprise_muhurta_logs (org_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_muhurta_logs_action
    ON enterprise_muhurta_logs (org_id, action_type);

COMMIT;
