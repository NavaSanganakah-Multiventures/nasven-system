-- =============================================================================
-- Migration: 0098_cowork_more_connectors.sql
-- Description: Extend Cowork connectors beyond Zoho Books (Gmail, Google Drive,
--   Slack, GitHub, Notion) and allow connector-sourced knowledge documents.
-- =============================================================================
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'cowork_connections_provider_check') THEN
    ALTER TABLE cowork_connections DROP CONSTRAINT cowork_connections_provider_check;
  END IF;
  ALTER TABLE cowork_connections
    ADD CONSTRAINT cowork_connections_provider_check
    CHECK (provider IN ('zoho_books', 'gmail', 'google_drive', 'slack', 'github', 'notion'));
END $$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'cowork_kb_documents_source_check') THEN
    ALTER TABLE cowork_kb_documents DROP CONSTRAINT cowork_kb_documents_source_check;
  END IF;
  ALTER TABLE cowork_kb_documents
    ADD CONSTRAINT cowork_kb_documents_source_check
    CHECK (source IN ('manual', 'url', 'custom_api', 'mcp', 'zoho', 'connector'));
END $$;
