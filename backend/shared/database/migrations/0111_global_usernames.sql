-- 0110 belongs to the registration uniqueness change (#921).
CREATE TABLE IF NOT EXISTS account_usernames (
    user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    username VARCHAR(30) NOT NULL UNIQUE CHECK (username ~ '^[a-z0-9][a-z0-9_-]{2,29}$')
);

-- Serialize profile writes with backfill. Invalid or ambiguous existing names
-- abort the migration rather than assigning one person's handle to another.
SET LOCAL lock_timeout = '3s';
SET LOCAL statement_timeout = '60s';
LOCK TABLE vartalekh_author_profiles IN SHARE ROW EXCLUSIVE MODE;
DO $$
BEGIN
  IF EXISTS (
    SELECT lower(btrim(username)) FROM vartalekh_author_profiles WHERE username IS NOT NULL
    GROUP BY 1 HAVING count(*) > 1 OR lower(btrim(username)) !~ '^[a-z0-9][a-z0-9_-]{2,29}$'
  ) THEN
    RAISE EXCEPTION 'Review invalid or conflicting public names before migration 0111';
  END IF;
END $$;
INSERT INTO account_usernames (user_id, username)
SELECT user_id, lower(btrim(username)) FROM vartalekh_author_profiles WHERE username IS NOT NULL;

-- VartaLekh keeps its public profile and existing rename semantics. No new
-- public profile is created by a private account claim.
-- Normalize before storage. Synchronize only after a real insert/update,
-- so INSERT ... ON CONFLICT DO NOTHING cannot allocate a name.
CREATE FUNCTION normalize_vartalekh_username() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.username := lower(btrim(NEW.username));
  RETURN NEW;
END $$;
CREATE TRIGGER normalize_vartalekh_username
BEFORE INSERT OR UPDATE OF username ON vartalekh_author_profiles
FOR EACH ROW EXECUTE FUNCTION normalize_vartalekh_username();

CREATE FUNCTION sync_vartalekh_username() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  previous_name text;
BEGIN
  IF NEW.username IS NULL THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' THEN previous_name := lower(btrim(OLD.username)); END IF;
  INSERT INTO account_usernames AS names(user_id, username)
    VALUES (NEW.user_id, NEW.username)
    ON CONFLICT (user_id) DO UPDATE SET username = EXCLUDED.username
    WHERE names.username = EXCLUDED.username OR names.username = previous_name;
  IF NOT FOUND THEN
    RAISE unique_violation USING MESSAGE = 'Account already has a different username';
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER sync_vartalekh_username
AFTER INSERT OR UPDATE OF username ON vartalekh_author_profiles
FOR EACH ROW EXECUTE FUNCTION sync_vartalekh_username();
