-- ==============================================================================
-- NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
-- Migration 0070: NASVEN Consult OIDC Client
--
-- Registers the consult marketplace (consult.astro.nasven.com) as a
-- first-party public PKCE client, exactly like nasven_astrology_web.
-- Rule 04 (additive only): a new row in oauth_clients, nothing else.
-- ==============================================================================

INSERT INTO oauth_clients (client_id, client_secret_hash, name, redirect_uris, is_public, is_active)
VALUES (
  'nasven_consult_web',
  NULL,
  'NASVEN Consult Web',
  ARRAY[
    'https://consult.astro.nasven.com/auth/callback',
    'http://localhost:3106/auth/callback',
    'http://127.0.0.1:3106/auth/callback'
  ],
  TRUE,
  TRUE
)
ON CONFLICT (client_id) DO NOTHING;
