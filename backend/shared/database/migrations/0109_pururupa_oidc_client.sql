-- Migration 0109: first-party Pururupa Web OIDC client.
-- Rule 04: additive seed, no secret for a public PKCE client. The Director
-- authorized exactly this HTTPS callback; no development/localhost URI.
INSERT INTO oauth_clients (client_id, client_secret_hash, name, redirect_uris, is_public, is_active)
VALUES (
  'nasven_pururupa_web',
  NULL,
  'Pururupa Web',
  ARRAY['https://pururupa.nasven.com/auth/callback'],
  TRUE,
  TRUE
)
ON CONFLICT (client_id) DO NOTHING;

-- An identical pre-existing registration is safe to replay. A conflicting
-- client ID must not be silently accepted, overwritten, or reactivated.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM oauth_clients
    WHERE client_id = 'nasven_pururupa_web'
      AND name = 'Pururupa Web'
      AND client_secret_hash IS NULL
      AND redirect_uris = ARRAY['https://pururupa.nasven.com/auth/callback']
      AND is_public = TRUE AND is_active = TRUE
    FOR UPDATE
  ) THEN
    RAISE EXCEPTION 'Pururupa OIDC client ID conflicts with an existing registration';
  END IF;
END $$;
