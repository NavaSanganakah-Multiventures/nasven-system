-- ==============================================================================
-- NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
-- Migration 0069: Push Notification Infrastructure (FCM + in-app feed)
-- Rule 04 (additive only), Rule 10 (org_id + composite index)
-- ==============================================================================

CREATE TABLE IF NOT EXISTS astrology_push_tokens (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    fcm_token TEXT NOT NULL,
    platform VARCHAR(20) NOT NULL DEFAULT 'android'
        CHECK (platform IN ('android', 'ios', 'web')),
    app_version VARCHAR(20),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_astrology_push_token UNIQUE (org_id, fcm_token)
);

CREATE INDEX IF NOT EXISTS idx_astrology_push_tokens_user
    ON astrology_push_tokens (org_id, user_id, is_active);

CREATE TABLE IF NOT EXISTS astrology_notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    type VARCHAR(40) NOT NULL
        CHECK (type IN (
            'BOOKING_CONFIRMED', 'BOOKING_CANCELLED', 'BOOKING_REMINDER',
            'PAYMENT_SUCCESS', 'PLAN_ACTIVATED', 'REVIEW_RECEIVED',
            'ASTROLOGER_VERIFIED', 'GENERAL'
        )),
    title VARCHAR(200) NOT NULL,
    body TEXT,
    data JSONB,
    read_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_astrology_notifications_user
    ON astrology_notifications (org_id, user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_astrology_notifications_unread
    ON astrology_notifications (org_id, user_id, read_at)
    WHERE read_at IS NULL;
