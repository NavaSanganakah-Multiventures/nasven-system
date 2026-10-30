-- ==============================================================================
-- Migration: 0016_hosting_domain_redirects.sql
-- Description: Add redirect_to to the hosting panel so a domain can 301/308
--              redirect to another (e.g. nasven.com -> www.nasven.com)
-- Additive only — no breaking changes.
-- ==============================================================================

ALTER TABLE hosting_domains ADD COLUMN IF NOT EXISTS redirect_to VARCHAR(253);