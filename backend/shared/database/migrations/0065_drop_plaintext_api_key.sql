-- ==============================================================================
-- NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
-- Migration 0065: Drop the plaintext astrology API key column
--
-- Phase 2 of migration 0064. Hash-only code is deployed everywhere (all
-- creation and lookup paths use api_key_hash; registration, /profile and
-- regenerate never read or write api_key), so the legacy plaintext column
-- can go. Existing rows keep their digests in api_key_hash — presented keys
-- keep working; nothing here can be used to recover a secret, by design.
-- ==============================================================================

ALTER TABLE astrology_api_keys
    DROP COLUMN IF EXISTS api_key;
