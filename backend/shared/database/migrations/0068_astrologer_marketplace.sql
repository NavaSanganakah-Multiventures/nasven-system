-- ==============================================================================
-- NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
-- Migration 0068: Astrologer Marketplace (profiles, services, slots, reviews)
--
-- Rule 04 (additive only): no existing column/table is dropped or renamed.
-- Rule 10: every table carries org_id + a composite B-Tree index.
-- Rule 09: appointments stay in `astrology_appointments`; the new
--          astrologer_id / astrologer_service_id columns are nullable so the
--          existing single-Acharya booking flow keeps working unchanged.
--
-- The partial unique index below is the atomic slot lock that prevents two
-- CONFIRMED appointments for the same astrologer, date and slot (the old
-- check-then-insert in code had a race window).
-- ==============================================================================

CREATE TABLE IF NOT EXISTS astrologers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    display_name VARCHAR(150) NOT NULL,
    bio TEXT,
    experience_years INTEGER NOT NULL DEFAULT 0
        CHECK (experience_years >= 0 AND experience_years <= 80),
    languages TEXT[] NOT NULL DEFAULT ARRAY['hi']::TEXT[],
    specialties TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    kyc_status VARCHAR(20) NOT NULL DEFAULT 'PENDING'
        CHECK (kyc_status IN ('PENDING', 'VERIFIED', 'REJECTED', 'SUSPENDED')),
    commission_percent NUMERIC(5, 2) NOT NULL DEFAULT 20.00
        CHECK (commission_percent >= 0 AND commission_percent <= 100),
    timezone_offset DOUBLE PRECISION NOT NULL DEFAULT 5.5,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_astrologers_org_user UNIQUE (org_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_astrologers_org_status
    ON astrologers (org_id, kyc_status, is_active);

CREATE TABLE IF NOT EXISTS astrologer_services (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    astrologer_id UUID NOT NULL REFERENCES astrologers(id) ON DELETE CASCADE,
    slug VARCHAR(80) NOT NULL,
    title VARCHAR(160) NOT NULL,
    description TEXT,
    duration_minutes INTEGER NOT NULL DEFAULT 30
        CHECK (duration_minutes >= 10 AND duration_minutes <= 240),
    fee_paise BIGINT NOT NULL DEFAULT 0 CHECK (fee_paise >= 0),
    currency VARCHAR(10) NOT NULL DEFAULT 'INR',
    product_code VARCHAR(80),
    supported_modes TEXT[] NOT NULL DEFAULT ARRAY['video', 'call', 'in_person']::TEXT[],
    sort_order INTEGER NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_astrologer_service_slug UNIQUE (astrologer_id, slug)
);

CREATE INDEX IF NOT EXISTS idx_astrologer_services_org
    ON astrologer_services (org_id, astrologer_id, is_active, sort_order);

CREATE TABLE IF NOT EXISTS astrologer_slots (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    astrologer_id UUID NOT NULL REFERENCES astrologers(id) ON DELETE CASCADE,
    weekday SMALLINT NOT NULL CHECK (weekday >= 0 AND weekday <= 6),
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    slot_minutes INTEGER NOT NULL DEFAULT 30
        CHECK (slot_minutes >= 10 AND slot_minutes <= 120),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_astrologer_slot UNIQUE (astrologer_id, weekday, start_time),
    CONSTRAINT chk_astrologer_slot_order CHECK (end_time > start_time)
);

CREATE INDEX IF NOT EXISTS idx_astrologer_slots_org
    ON astrologer_slots (org_id, astrologer_id, weekday, is_active);

CREATE TABLE IF NOT EXISTS astrologer_time_off (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    astrologer_id UUID NOT NULL REFERENCES astrologers(id) ON DELETE CASCADE,
    off_date DATE NOT NULL,
    reason VARCHAR(200),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_astrologer_time_off UNIQUE (astrologer_id, off_date)
);

CREATE INDEX IF NOT EXISTS idx_astrologer_time_off_org
    ON astrologer_time_off (org_id, astrologer_id, off_date);

-- Nullable on purpose: legacy single-Acharya bookings keep astrologer_id NULL.
ALTER TABLE astrology_appointments
    ADD COLUMN IF NOT EXISTS astrologer_id UUID
        REFERENCES astrologers(id) ON DELETE SET NULL;

ALTER TABLE astrology_appointments
    ADD COLUMN IF NOT EXISTS astrologer_service_id UUID
        REFERENCES astrologer_services(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_astro_appt_astrologer_date
    ON astrology_appointments (org_id, astrologer_id, preferred_date, status);

-- Atomic slot lock: at most one CONFIRMED appointment per astrologer/date/slot.
CREATE UNIQUE INDEX IF NOT EXISTS uq_astro_appt_astrologer_confirmed_slot
    ON astrology_appointments (org_id, astrologer_id, preferred_date, preferred_slot)
    WHERE status = 'CONFIRMED' AND astrologer_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS astrology_reviews (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    appointment_id UUID NOT NULL REFERENCES astrology_appointments(id) ON DELETE CASCADE,
    astrologer_id UUID NOT NULL REFERENCES astrologers(id) ON DELETE CASCADE,
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    rating SMALLINT NOT NULL CHECK (rating >= 1 AND rating <= 5),
    comment TEXT,
    is_published BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_astrology_review_appointment UNIQUE (appointment_id)
);

CREATE INDEX IF NOT EXISTS idx_astrology_reviews_astrologer
    ON astrology_reviews (org_id, astrologer_id, is_published, created_at DESC);
