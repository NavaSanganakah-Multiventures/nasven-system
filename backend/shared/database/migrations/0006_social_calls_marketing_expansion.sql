-- ==============================================================================
-- NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
-- Migration 0006: Social Omnichannel, Calls, Marketing, Deals, Payments & Ashram Seva
-- ==============================================================================

-- 1. Social Omnichannel Conversations & Messages (WhatsApp, Meta, Web)
CREATE TABLE IF NOT EXISTS social_conversations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    platform VARCHAR(50) NOT NULL DEFAULT 'WHATSAPP', -- 'WHATSAPP', 'META', 'TELEGRAM', 'WEB_CHAT'
    customer_id VARCHAR(100) NOT NULL,
    customer_name VARCHAR(150),
    channel_identifier VARCHAR(100) NOT NULL,
    last_message TEXT,
    last_message_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS social_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    conversation_id UUID NOT NULL REFERENCES social_conversations(id) ON DELETE CASCADE,
    sender_type VARCHAR(30) NOT NULL DEFAULT 'CUSTOMER', -- 'CUSTOMER', 'AGENT', 'BOT'
    message_type VARCHAR(30) NOT NULL DEFAULT 'TEXT', -- 'TEXT', 'IMAGE', 'DOCUMENT', 'AUDIO'
    content TEXT NOT NULL,
    media_url TEXT,
    status VARCHAR(30) NOT NULL DEFAULT 'SENT', -- 'QUEUED', 'SENT', 'DELIVERED', 'READ'
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 2. WebRTC & Voice Calling Sessions
CREATE TABLE IF NOT EXISTS call_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    caller_id VARCHAR(100) NOT NULL,
    receiver_id VARCHAR(100) NOT NULL,
    room_id VARCHAR(120) NOT NULL UNIQUE,
    call_type VARCHAR(30) NOT NULL DEFAULT 'VOICE', -- 'VOICE', 'VIDEO'
    status VARCHAR(30) NOT NULL DEFAULT 'RINGING', -- 'RINGING', 'CONNECTED', 'COMPLETED', 'MISSED', 'REJECTED'
    duration_seconds INT NOT NULL DEFAULT 0,
    started_at TIMESTAMPTZ,
    ended_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 3. CRM Deals & Sales Pipelines
CREATE TABLE IF NOT EXISTS crm_deals (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    title VARCHAR(200) NOT NULL,
    contact_id UUID REFERENCES crm_contacts(id) ON DELETE SET NULL,
    pipeline_stage VARCHAR(50) NOT NULL DEFAULT 'QUALIFICATION', -- 'QUALIFICATION', 'PROPOSAL', 'NEGOTIATION', 'CLOSED_WON', 'CLOSED_LOST'
    amount NUMERIC(15, 2) NOT NULL DEFAULT 0,
    currency VARCHAR(10) NOT NULL DEFAULT 'INR',
    probability INT NOT NULL DEFAULT 20,
    expected_close_date DATE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 4. Books Payments & Transaction Receipts
CREATE TABLE IF NOT EXISTS books_payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    invoice_id UUID REFERENCES books_invoices(id) ON DELETE SET NULL,
    amount NUMERIC(15, 2) NOT NULL,
    currency VARCHAR(10) NOT NULL DEFAULT 'INR',
    payment_method VARCHAR(50) NOT NULL DEFAULT 'UPI', -- 'UPI', 'NET_BANKING', 'CARD', 'NEFT', 'CASH'
    transaction_reference VARCHAR(100) NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'COMPLETED', -- 'PENDING', 'COMPLETED', 'FAILED', 'REFUNDED'
    paid_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 5. Marketing Lead Ingestion Forms & Submissions
CREATE TABLE IF NOT EXISTS marketing_forms (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    title VARCHAR(150) NOT NULL,
    form_fields JSONB NOT NULL DEFAULT '[]'::jsonb,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS marketing_submissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    form_id UUID NOT NULL REFERENCES marketing_forms(id) ON DELETE CASCADE,
    form_data JSONB NOT NULL DEFAULT '{}'::jsonb,
    ip_address VARCHAR(45),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 6. Yagya Ashram Seva / Puja Bookings
CREATE TABLE IF NOT EXISTS ashram_seva_bookings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    devotee_name VARCHAR(150) NOT NULL,
    contact_phone VARCHAR(30) NOT NULL,
    email VARCHAR(255),
    seva_type VARCHAR(100) NOT NULL, -- 'RUDRA_ABHISHEK', 'GAYATRI_HAVAN', 'ANNADAAN', 'VEDA_PARAYAN'
    date_of_seva DATE NOT NULL,
    sankalpa_gotra VARCHAR(100),
    contribution_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
    status VARCHAR(30) NOT NULL DEFAULT 'CONFIRMED', -- 'PENDING', 'CONFIRMED', 'COMPLETED'
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
