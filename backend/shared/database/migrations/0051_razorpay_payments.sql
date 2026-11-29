-- ==============================================================================
-- NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
-- Migration 0051: Razorpay payments — plans, orders, payments, subscriptions
-- Rule 04 (additive only), Rule 10 (org_id + B-Tree indexes), Rule 18 (pure SQL)
--
-- The database is the source of truth for pricing. No plan id, amount or price
-- is hardcoded in application code; `razorpay_plans` is synced both ways with
-- the Razorpay dashboard (see modules/payments/plans.sync.service.ts).
-- ==============================================================================

BEGIN;

-- Plan catalogue: one row per sellable plan, mapped to a Razorpay plan id.
CREATE TABLE IF NOT EXISTS razorpay_plans (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    plan_code VARCHAR(60) NOT NULL UNIQUE,
    razorpay_plan_id VARCHAR(60) UNIQUE,
    name VARCHAR(160) NOT NULL,
    description TEXT,
    amount_paise BIGINT NOT NULL CHECK (amount_paise >= 100),
    currency VARCHAR(10) NOT NULL DEFAULT 'INR',
    period VARCHAR(20) NOT NULL DEFAULT 'monthly'
        CHECK (period IN ('daily', 'weekly', 'monthly', 'quarterly', 'yearly')),
    interval_count INTEGER NOT NULL DEFAULT 1 CHECK (interval_count >= 1),
    product_kind VARCHAR(40) NOT NULL DEFAULT 'astrology_plan',
    source VARCHAR(20) NOT NULL DEFAULT 'code' CHECK (source IN ('code', 'dashboard')),
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'ARCHIVED')),
    notes JSONB NOT NULL DEFAULT '{}'::jsonb,
    synced_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_razorpay_plans_kind_status
    ON razorpay_plans (product_kind, status, amount_paise);

-- One-time purchases: a report, a single module, a licence.
CREATE TABLE IF NOT EXISTS razorpay_orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    product_kind VARCHAR(40) NOT NULL,
    product_ref VARCHAR(120),
    plan_code VARCHAR(60),
    amount_paise BIGINT NOT NULL CHECK (amount_paise >= 100),
    currency VARCHAR(10) NOT NULL DEFAULT 'INR',
    receipt VARCHAR(80) NOT NULL UNIQUE,
    razorpay_order_id VARCHAR(60) UNIQUE,
    status VARCHAR(20) NOT NULL DEFAULT 'CREATED'
        CHECK (status IN ('CREATED', 'ATTEMPTED', 'PAID', 'FAILED', 'EXPIRED', 'REFUNDED')),
    notes JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_razorpay_orders_org_status
    ON razorpay_orders (org_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_razorpay_orders_user
    ON razorpay_orders (user_id, created_at DESC);

-- Payments: every captured/failed attempt against an order.
CREATE TABLE IF NOT EXISTS razorpay_payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id UUID REFERENCES razorpay_orders(id) ON DELETE CASCADE,
    razorpay_payment_id VARCHAR(60) NOT NULL UNIQUE,
    razorpay_order_id VARCHAR(60),
    amount_paise BIGINT NOT NULL CHECK (amount_paise >= 0),
    currency VARCHAR(10) NOT NULL DEFAULT 'INR',
    method VARCHAR(30),
    status VARCHAR(30) NOT NULL DEFAULT 'CREATED',
    error_code VARCHAR(60),
    error_description TEXT,
    captured_at TIMESTAMPTZ,
    raw JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_razorpay_payments_order
    ON razorpay_payments (order_id, created_at DESC);

-- Recurring subscriptions (Razorpay plan + subscription entities).
CREATE TABLE IF NOT EXISTS razorpay_subscriptions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    plan_code VARCHAR(60) NOT NULL,
    razorpay_plan_id VARCHAR(60),
    razorpay_subscription_id VARCHAR(60) NOT NULL UNIQUE,
    status VARCHAR(30) NOT NULL DEFAULT 'CREATED',
    total_count INTEGER,
    paid_count INTEGER NOT NULL DEFAULT 0,
    current_start TIMESTAMPTZ,
    current_end TIMESTAMPTZ,
    short_url TEXT,
    notes JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_razorpay_subscriptions_org
    ON razorpay_subscriptions (org_id, status, created_at DESC);

-- Webhook log: `event_id` is the idempotency key (x-razorpay-event-id header).
CREATE TABLE IF NOT EXISTS razorpay_webhook_events (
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

CREATE INDEX IF NOT EXISTS idx_razorpay_webhook_events_type
    ON razorpay_webhook_events (event_type, received_at DESC);

COMMIT;
