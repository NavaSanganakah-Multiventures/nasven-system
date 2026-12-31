-- Fail promptly under contention. Index builds still require a maintenance window.
SET LOCAL lock_timeout = '3s';
SET LOCAL statement_timeout = '60s';
-- Comparison keys only. Never rewrite login addresses or link identities.
CREATE FUNCTION nasven_email_key_v1(address text) RETURNS text
LANGUAGE sql IMMUTABLE STRICT AS $$
  SELECT CASE
    WHEN normalized ~ '^[a-z0-9.]+([+][^@]*)?@(gmail|googlemail)[.]com$'
      THEN replace(split_part(split_part(normalized, '@', 1), '+', 1), '.', '') || '@gmail.com'
    ELSE normalized END
  FROM (SELECT lower(btrim(address)) AS normalized) AS input
$$;

CREATE FUNCTION nasven_phone_key_v1(number_text text) RETURNS text
LANGUAGE sql IMMUTABLE STRICT AS $$
  SELECT CASE WHEN number_text ~ '^[+0-9 ().-]+$'
    THEN nullif(regexp_replace(number_text, '[^0-9]', '', 'g'), '')
    ELSE btrim(number_text) END
$$;

-- Refuse ambiguous upgrades without printing user identifiers or deleting data.
DO $$
BEGIN
  IF EXISTS (SELECT nasven_email_key_v1(email) FROM users GROUP BY 1 HAVING count(*) > 1)
    OR EXISTS (SELECT nasven_phone_key_v1(phone) FROM users
               WHERE nasven_phone_key_v1(phone) IS NOT NULL GROUP BY 1 HAVING count(*) > 1)
  THEN
    RAISE EXCEPTION 'Identity collisions require reviewed reconciliation before migration 0110';
  END IF;
END $$;

CREATE UNIQUE INDEX users_email_identity_v1 ON users (nasven_email_key_v1(email));
CREATE UNIQUE INDEX users_phone_identity_v1 ON users (nasven_phone_key_v1(phone));
