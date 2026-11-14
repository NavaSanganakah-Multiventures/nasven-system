-- ==============================================================================
-- NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
-- Migration 0046: Public site inquiry + OTP sign-in
--
-- Why: www.nasven.com posts to /api/inquiry and /api/auth/otp/*. Those routes
-- only ever existed in a Cloudflare worker that production never ran, so the
-- contact form and the OTP sign-in failed silently. These are the tables the
-- core API needs to serve them honestly.
--
-- Rule 04 (additive only), Rule 10 (indexes), Rule 12 (status labels).
-- ==============================================================================

BEGIN;

-- Contact-form enquiries from the public site.
CREATE TABLE IF NOT EXISTS public_inquiries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    organization TEXT,
    subject TEXT,
    message TEXT,
    source TEXT NOT NULL DEFAULT 'nasven-site',
    ip_hash TEXT,
    user_agent TEXT,
    status TEXT NOT NULL DEFAULT 'NEW' CHECK (status IN ('NEW', 'READ', 'REPLIED', 'SPAM')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_public_inquiries_created_at ON public_inquiries (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_public_inquiries_email ON public_inquiries (email);

-- One-time codes. Only a SHA-256 hash is stored, never the code itself.
CREATE TABLE IF NOT EXISTS public_otp_codes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email TEXT NOT NULL,
    code_hash TEXT NOT NULL,
    purpose TEXT NOT NULL DEFAULT 'sso',
    attempts INTEGER NOT NULL DEFAULT 0,
    consumed_at TIMESTAMPTZ,
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_public_otp_email_created ON public_otp_codes (email, created_at DESC);

-- Sessions issued after a successful OTP verify. Token stored hashed.
CREATE TABLE IF NOT EXISTS public_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email TEXT NOT NULL,
    token_hash TEXT NOT NULL UNIQUE,
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_public_sessions_token ON public_sessions (token_hash);

COMMIT;
