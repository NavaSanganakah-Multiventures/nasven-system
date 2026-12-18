-- =============================================================================
-- Migration: 0099_cowork_zoho_more_connectors.sql
-- Description: Extend Cowork OAuth connectors with Zoho Mail and Zoho
--   Projects (same encrypted cowork_connections table as 0090/0098).
-- =============================================================================

DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'cowork_connections_provider_check'
    ) THEN
        ALTER TABLE cowork_connections DROP CONSTRAINT cowork_connections_provider_check;
    END IF;
    ALTER TABLE cowork_connections
        ADD CONSTRAINT cowork_connections_provider_check
        CHECK (provider IN ('zoho_books', 'gmail', 'google_drive', 'slack', 'github', 'notion', 'zoho_mail', 'zoho_projects'));
END $$;
