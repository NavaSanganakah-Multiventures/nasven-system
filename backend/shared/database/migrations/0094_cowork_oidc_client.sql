-- ==============================================================================
-- NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
-- Migration 0094: NASVEN Cowork OIDC Client
--
-- Registers the standalone cowork app (cowork.nasven.com; the page that
-- used to live inside the astrology app at /cowork) as a first-party
-- public PKCE client, exactly like nasven_astrology_web (0066) and
-- nasven_consult_web (0070). Rule 04 (additive only): a new row in
-- oauth_clients, nothing else.
-- ==============================================================================

INSERT INTO oauth_clients (client_id, client_secret_hash, name, redirect_uris, is_public, is_active)
VALUES (
  'nasven_cowork_web',
  NULL,
  'NASVEN Cowork Web',
  ARRAY[
    'https://cowork.nasven.com/auth/callback',
    'http://localhost:3105/auth/callback',
    'http://127.0.0.1:3105/auth/callback'
  ],
  TRUE,
  TRUE
)
ON CONFLICT (client_id) DO NOTHING;
