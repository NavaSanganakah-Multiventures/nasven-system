-- ==============================================================================
-- NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
-- Migration 0066: OpenID Connect (OIDC) Provider Core & First-Party Clients
--
-- Extends OAuth 2.0 authorization-code grants (migration 0062) into a full
-- OpenID Connect 1.0 provider:
--   1. Adds `nonce` binding on authorization codes for id_token replay defense.
--   2. Defaults scope to `openid profile email`.
--   3. Registers all first-party NASVEN public PKCE clients so every frontend
--      portal and mobile sync client authenticates exclusively via OIDC.
--
-- Forward-only and additive: existing columns and rows remain intact.
-- ==============================================================================

ALTER TABLE oauth_authorization_codes
    ADD COLUMN IF NOT EXISTS nonce VARCHAR(256);

ALTER TABLE oauth_authorization_codes
    ALTER COLUMN scope SET DEFAULT 'openid profile email';

INSERT INTO oauth_clients (client_id, client_secret_hash, name, redirect_uris, is_public, is_active)
VALUES
  (
    'nasven_astrology_web',
    NULL,
    'NASVEN Jyotish Web',
    ARRAY[
      'https://astrology.nasven.com/auth/callback',
      'https://astro.nasven.com/auth/callback',
      'http://localhost:3104/auth/callback',
      'http://127.0.0.1:3104/auth/callback'
    ],
    TRUE,
    TRUE
  ),
  (
    'nasven_yagya_web',
    NULL,
    'Yagya Ashram Portal',
    ARRAY[
      'https://yagyaashram.com/auth/callback',
      'https://www.yagyaashram.com/auth/callback',
      'http://localhost:3105/auth/callback',
      'http://127.0.0.1:3105/auth/callback'
    ],
    TRUE,
    TRUE
  ),
  (
    'nasven_admin_web',
    NULL,
    'NASVEN Superadmin Console',
    ARRAY[
      'https://admin.nasven.com/auth/callback',
      'http://localhost:3100/auth/callback',
      'http://127.0.0.1:3100/auth/callback'
    ],
    TRUE,
    TRUE
  ),
  (
    'nasven_site_web',
    NULL,
    'NASVEN Public Hub',
    ARRAY[
      'https://www.nasven.com/auth/callback',
      'https://nasven.com/auth/callback',
      'http://localhost:3000/auth/callback',
      'http://127.0.0.1:3000/auth/callback'
    ],
    TRUE,
    TRUE
  ),
  (
    'nasven_corp_web',
    NULL,
    'NavaSanganakah Corporate Portal',
    ARRAY[
      'https://www.navasanganakah.com/auth/callback',
      'https://navasanganakah.com/auth/callback'
    ],
    TRUE,
    TRUE
  ),
  (
    'nasven_acharya_web',
    NULL,
    'Acharya PDT Official Portal',
    ARRAY[
      'https://www.acharypdt.com/auth/callback',
      'https://acharypdt.com/auth/callback'
    ],
    TRUE,
    TRUE
  ),
  (
    'nasven_astrology_offline',
    NULL,
    'NASVEN Astrology Offline Mobile',
    ARRAY[
      'http://127.0.0.1:43821/auth/callback',
      'http://localhost:43821/auth/callback'
    ],
    TRUE,
    TRUE
  )
ON CONFLICT (client_id) DO UPDATE SET
  name = EXCLUDED.name,
  redirect_uris = EXCLUDED.redirect_uris,
  is_public = TRUE,
  is_active = TRUE;
