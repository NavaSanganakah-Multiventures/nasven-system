-- ==============================================================================
-- NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
-- Migration 0007: Enterprise Script Execution Tracking & Schema Migrations Log
-- Guarantees 100% Idempotency: Scripts and Migrations execute only once.
-- ==============================================================================

-- 1. SQL Schema Migrations Registry
CREATE TABLE IF NOT EXISTS _schema_migrations (
    id SERIAL PRIMARY KEY,
    version VARCHAR(50) NOT NULL UNIQUE,
    name VARCHAR(255) NOT NULL,
    checksum VARCHAR(64) NOT NULL,
    execution_time_ms INTEGER NOT NULL,
    applied_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 2. Shell & Bash System Scripts Registry
CREATE TABLE IF NOT EXISTS system_script_executions (
    id SERIAL PRIMARY KEY,
    script_name VARCHAR(255) NOT NULL UNIQUE,
    status VARCHAR(50) NOT NULL, -- 'SUCCESS', 'FAILED', 'SKIPPED'
    checksum VARCHAR(64),
    execution_time_ms INTEGER,
    executed_by VARCHAR(100) DEFAULT 'system',
    metadata JSONB DEFAULT '{}',
    executed_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Index for instant status lookups
CREATE INDEX IF NOT EXISTS idx_script_exec_name_status ON system_script_executions(script_name, status);
CREATE INDEX IF NOT EXISTS idx_schema_mig_version ON _schema_migrations(version);
