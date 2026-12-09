-- ==============================================================================
-- NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
-- Migration 0067: Astrology Dual-Gateway Subscriptions (Razorpay + Zoho Payments)
-- Rule 04 (additive only), Rule 10 (org_id + B-Tree indexes), Rule 18 (pure SQL)
-- ==============================================================================

BEGIN;

-- 1. Add 'acharya' tier to astrology_plans alongside 'free', 'pro', 'enterprise'.
INSERT INTO astrology_plans (name, dashboard_limit, api_limit, price_inr)
VALUES ('acharya', 5000, 25000, 1999.00)
ON CONFLICT (name) DO NOTHING;

-- 2. Seed monthly & yearly recurring astrology billing catalog rows in `razorpay_plans`.
--    Both Razorpay and Zoho Payments read prices/periods from this table.
INSERT INTO razorpay_plans (
    plan_code,
    name,
    description,
    amount_paise,
    currency,
    period,
    interval_count,
    product_kind,
    source,
    status,
    notes
) VALUES
(
    'astrology_pro_monthly',
    'pro',
    'Jyotish Pro (Monthly) — 1,000 dashboard & 5,000 API calculations/month',
    99900,
    'INR',
    'monthly',
    1,
    'astrology_plan',
    'code',
    'ACTIVE',
    '{"tier":"pro","cycle":"monthly","display_name":"Jyotish Pro"}'::jsonb
),
(
    'astrology_pro_yearly',
    'pro',
    'Jyotish Pro (Yearly) — 1,000 dashboard & 5,000 API calculations/month (2 months free)',
    999000,
    'INR',
    'yearly',
    1,
    'astrology_plan',
    'code',
    'ACTIVE',
    '{"tier":"pro","cycle":"yearly","display_name":"Jyotish Pro"}'::jsonb
),
(
    'astrology_acharya_monthly',
    'acharya',
    'Jyotish Acharya (Monthly) — 5,000 dashboard & 25,000 API calculations/month',
    199900,
    'INR',
    'monthly',
    1,
    'astrology_plan',
    'code',
    'ACTIVE',
    '{"tier":"acharya","cycle":"monthly","display_name":"Jyotish Acharya"}'::jsonb
),
(
    'astrology_acharya_yearly',
    'acharya',
    'Jyotish Acharya (Yearly) — 5,000 dashboard & 25,000 API calculations/month (2 months free)',
    1999000,
    'INR',
    'yearly',
    1,
    'astrology_plan',
    'code',
    'ACTIVE',
    '{"tier":"acharya","cycle":"yearly","display_name":"Jyotish Acharya"}'::jsonb
)
ON CONFLICT (plan_code) DO NOTHING;

-- 3. Extend razorpay_subscriptions cleanly so both Razorpay & Zoho subscriptions
--    share one auditable entitlement ledger without breaking existing constraints.
ALTER TABLE razorpay_subscriptions
    ADD COLUMN IF NOT EXISTS gateway VARCHAR(20) NOT NULL DEFAULT 'RAZORPAY',
    ADD COLUMN IF NOT EXISTS last_payment_id VARCHAR(80),
    ADD COLUMN IF NOT EXISTS cancel_at_period_end BOOLEAN NOT NULL DEFAULT FALSE;

-- 4. Zoho Payments India: payment sessions & idempotent webhook log.
CREATE TABLE IF NOT EXISTS zoho_payment_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    product_kind VARCHAR(40) NOT NULL,
    product_ref VARCHAR(120),
    plan_code VARCHAR(60),
    amount_paise BIGINT NOT NULL CHECK (amount_paise >= 100),
    currency VARCHAR(10) NOT NULL DEFAULT 'INR',
    reference_number VARCHAR(80) NOT NULL UNIQUE,
    zoho_session_id VARCHAR(120) UNIQUE,
    zoho_payment_id VARCHAR(120) UNIQUE,
    status VARCHAR(30) NOT NULL DEFAULT 'CREATED'
        CHECK (status IN ('CREATED', 'PENDING', 'PAID', 'FAILED', 'EXPIRED', 'REFUNDED')),
    notes JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_zoho_sessions_org_status
    ON zoho_payment_sessions (org_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_zoho_sessions_user
    ON zoho_payment_sessions (user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS zoho_webhook_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id VARCHAR(120) NOT NULL UNIQUE,
    event_type VARCHAR(80) NOT NULL,
    signature_valid BOOLEAN NOT NULL DEFAULT false,
    processed BOOLEAN NOT NULL DEFAULT false,
    error TEXT,
    payload JSONB NOT NULL DEFAULT '{}'::jsonb,
    received_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    processed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_zoho_webhook_events_type
    ON zoho_webhook_events (event_type, received_at DESC);

COMMIT;
