-- NASVEN Jyotish Offline — schema v1
-- Local SQLite on the device. No network, no server, no sync.
--
-- Conventions:
--   * dates are TEXT, ISO-8601 ('YYYY-MM-DD'), times are TEXT 'HH:MM:SS'
--   * instants are TEXT, ISO-8601 UTC with a Z suffix
--   * money is INTEGER, paise (never float)
--   * deletes are soft: is_archived = 1

PRAGMA foreign_keys = ON;

-- One row only. The astrologer who owns this phone.
CREATE TABLE astrologer_profile (
  id             INTEGER PRIMARY KEY CHECK (id = 1),
  name           TEXT    NOT NULL,
  firm_name      TEXT,
  phone          TEXT,
  email          TEXT,
  address        TEXT,
  logo_path      TEXT,
  signature_path TEXT,
  footer_note    TEXT,
  updated_at     TEXT    NOT NULL
);

CREATE TABLE clients (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  name              TEXT    NOT NULL,
  father_name       TEXT,
  mother_name       TEXT,
  grandfather_name  TEXT,
  gender            TEXT    CHECK (gender IN ('male','female','other') OR gender IS NULL),
  dob               TEXT    NOT NULL,            -- 'YYYY-MM-DD'
  tob               TEXT    NOT NULL,            -- 'HH:MM:SS'
  tz_offset         REAL    NOT NULL DEFAULT 5.5,
  place_name        TEXT    NOT NULL,
  lat               REAL    NOT NULL,
  lon               REAL    NOT NULL,
  description       TEXT,
  is_archived       INTEGER NOT NULL DEFAULT 0 CHECK (is_archived IN (0,1)),
  created_at        TEXT    NOT NULL,
  updated_at        TEXT    NOT NULL
);

CREATE INDEX idx_clients_name     ON clients(name);
CREATE INDEX idx_clients_archived ON clients(is_archived, name);

-- Charts are a cache computed from the client's birth data, never edited by hand.
-- engine_version lets a future engine fix mark old charts stale instead of
-- silently changing a report the astrologer has already printed.
CREATE TABLE charts (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  client_id      INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  chart_type     TEXT    NOT NULL CHECK (chart_type IN ('d1','moon','d9')),
  engine_version TEXT    NOT NULL,
  payload_json   TEXT    NOT NULL,
  computed_at    TEXT    NOT NULL,
  is_stale       INTEGER NOT NULL DEFAULT 0 CHECK (is_stale IN (0,1)),
  UNIQUE (client_id, chart_type, engine_version)
);

CREATE INDEX idx_charts_client ON charts(client_id);

CREATE TABLE consultations (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  client_id    INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  held_on      TEXT    NOT NULL,                 -- 'YYYY-MM-DD'
  mode         TEXT    NOT NULL CHECK (mode IN ('call','whatsapp','person','other')),
  subject      TEXT,
  notes        TEXT,
  fee_paise    INTEGER NOT NULL DEFAULT 0
               CHECK (fee_paise >= 0 AND typeof(fee_paise) = 'integer'),
  follow_up_on TEXT,
  status       TEXT    NOT NULL DEFAULT 'done' CHECK (status IN ('planned','done','cancelled')),
  created_at   TEXT    NOT NULL
);

CREATE INDEX idx_consult_client ON consultations(client_id, held_on DESC);
CREATE INDEX idx_consult_follow ON consultations(follow_up_on) WHERE follow_up_on IS NOT NULL;

CREATE TABLE reminders (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  client_id  INTEGER REFERENCES clients(id) ON DELETE CASCADE,
  due_on     TEXT    NOT NULL,                   -- 'YYYY-MM-DD'
  kind       TEXT    NOT NULL CHECK (kind IN ('birthday','anniversary','followup','muhurat','custom')),
  note       TEXT,
  is_done    INTEGER NOT NULL DEFAULT 0 CHECK (is_done IN (0,1)),
  created_at TEXT    NOT NULL
);

CREATE INDEX idx_reminders_due ON reminders(is_done, due_on);

CREATE TABLE reports (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  client_id        INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  chart_id         INTEGER REFERENCES charts(id) ON DELETE SET NULL,
  template_version TEXT    NOT NULL,
  generated_at     TEXT    NOT NULL,
  file_path        TEXT    NOT NULL
);

CREATE INDEX idx_reports_client ON reports(client_id, generated_at DESC);
