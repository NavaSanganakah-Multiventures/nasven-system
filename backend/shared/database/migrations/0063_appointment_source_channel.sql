-- ==============================================================================
-- NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
-- Migration 0063: Unified appointment database (Rule 04, additive only)
--
-- Both consultation frontends now write to the same table:
--   * astrology.nasven.com  (source_channel = 'astrology')
--   * www.acharypdt.com     (source_channel = 'acharypdt')
--
-- The Acharya PDT site previously kept appointments in its own local SQLite
-- database (acharya.db) that production never even ran. Recording the origin
-- on the appointment itself keeps one calendar, one slot book and one admin
-- queue, while still showing which site a request came from.
--
-- Forward-only and additive: existing rows default to 'astrology', which is
-- where every row booked so far actually came from.
-- ==============================================================================

ALTER TABLE astrology_appointments
    ADD COLUMN IF NOT EXISTS source_channel VARCHAR(40) NOT NULL DEFAULT 'astrology';

DO $$
BEGIN
    ALTER TABLE astrology_appointments
        ADD CONSTRAINT chk_astro_appointments_source_channel
        CHECK (source_channel IN ('astrology', 'acharypdt'));
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

CREATE INDEX IF NOT EXISTS idx_astro_appointments_source
    ON astrology_appointments (org_id, source_channel, created_at DESC);
