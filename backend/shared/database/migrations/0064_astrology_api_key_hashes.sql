-- ==============================================================================
-- NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
-- Migration 0064: Astrology API keys at rest — hashes only (Rule 04, additive)
--
-- astrology_api_keys.api_key stored the raw "ak_…"/"sk_live_…" secret in
-- plaintext, so any database read (backup, dump, SQL injection elsewhere)
-- handed out every customer's usable key. Keys are now stored as SHA-256
-- digests (api_key_hash), looked up by hashing the presented value — the
-- same treatment OAuth client secrets already get (migration 0062).
-- Presenting an existing key keeps working unchanged: only storage changes.
--
-- api_key_last4 keeps the owner-facing masked display ("••••••a1b2") working
-- without the secret. The plaintext is returned exactly once at creation:
--  * POST /api/v1/astrology/profile/api-key/regenerate (rotation), and
--  * GET /profile when it had to create the row itself.
--
-- api_key becomes nullable and is no longer written; a follow-up migration
-- drops the column once every deploy runs hash-only code.
-- ==============================================================================

ALTER TABLE astrology_api_keys
    ADD COLUMN IF NOT EXISTS api_key_hash VARCHAR(64);

ALTER TABLE astrology_api_keys
    ADD COLUMN IF NOT EXISTS api_key_last4 VARCHAR(4);

UPDATE astrology_api_keys
   SET api_key_hash = encode(sha256(convert_to(api_key, 'UTF8')), 'hex'),
       api_key_last4 = right(api_key, 4)
 WHERE api_key IS NOT NULL AND api_key_hash IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_astro_api_keys_hash
    ON astrology_api_keys (api_key_hash)
    WHERE api_key_hash IS NOT NULL;

ALTER TABLE astrology_api_keys
    ALTER COLUMN api_key DROP NOT NULL;
