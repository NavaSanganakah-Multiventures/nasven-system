-- ==============================================================================
-- Migration: 0015_hosting_panel.sql
-- Description: Sovereign Hosting Panel — Dynamic Domains, Origin Certificates
--              & Caddy Reverse-Proxy Registry
-- Runs strictly ONCE via _schema_migrations (atomic transaction).
-- ==============================================================================

-- Master Hosting Domains Registry (one row per public domain/subdomain)
CREATE TABLE IF NOT EXISTS hosting_domains (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    domain VARCHAR(253) NOT NULL UNIQUE,
    target_port INTEGER NOT NULL CHECK (target_port BETWEEN 1 AND 65535),
    tls_mode VARCHAR(20) NOT NULL DEFAULT 'origin', -- 'origin' = uploaded Origin CA cert | 'auto' = managed by Caddy/CF
    cert_path VARCHAR(500),
    key_path VARCHAR(500),
    notes VARCHAR(500),
    is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_hosting_domains_enabled ON hosting_domains (is_enabled);

-- Seed the standard sovereign multi-port topology (matching infrastructure/caddy/Caddyfile)
INSERT INTO hosting_domains (domain, target_port, notes)
VALUES
    ('api.nasven.com',        3000, 'Core API Gateway (Hono)'),
    ('admin.nasven.com',      3100, 'Superadmin Master Console'),
    ('nasven.com',            3001, 'Public Web Portal & Brand Landing'),
    ('www.nasven.com',        3001, 'Public Web Portal (www)'),
    ('lms.nasven.com',        3101, 'Adityanveshan LMS'),
    ('crm.nasven.com',        3102, 'NASVEN Sovereign CRM'),
    ('books.nasven.com',      3103, 'Sovereign Books & ERP'),
    ('astrology.nasven.com',  3104, 'Vedic Astrology & Jyotish Engine'),
    ('livekit.nasven.com',    7880, 'LiveKit WebRTC Signaling')
ON CONFLICT (domain) DO NOTHING;