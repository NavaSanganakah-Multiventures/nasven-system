-- =============================================================================
-- Migration: 0105_cowork_connection_scopes_text.sql
-- Description: Widen cowork_connections.scopes from VARCHAR(255) to TEXT.
--   The full-access Zoho Books grant (15 × "ZohoBooks.<module>.ALL") is 372
--   characters, so the OAuth callback's upsert failed on the 255 limit and
--   users saw only the generic "कनेक्शन में त्रुटि हुई" page. TEXT has no
--   length cap; the value is a scope list, not an indexed key.
-- =============================================================================

ALTER TABLE cowork_connections ALTER COLUMN scopes TYPE TEXT;
