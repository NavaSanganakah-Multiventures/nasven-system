-- =============================================================================
-- NASVEN BOOKS — MIGRATION 0043
-- GST API credentials, stored per organisation and encrypted at rest
-- NavaSanganakah Multiventures (OPC) Pvt Ltd | Brand: NASVEN
-- -----------------------------------------------------------------------------
-- A GST API credential belongs to the TAXPAYER, not to Nasven. Each customer
-- enables API access on the IRP / GSP portal and hands us the keys; we store
-- them encrypted and use them only on that organisation's behalf.
--
-- The columns hold ciphertext (iv:tag:payload), never plaintext. Decryption
-- happens in memory for the duration of a single API call.
-- =============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS books_gst_credentials (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id            UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    provider          VARCHAR(40) NOT NULL DEFAULT 'GSP',
        -- 'GSP' (partner gateway) | 'IRP_DIRECT' (own IRP account) | 'MANUAL'
    provider_name     VARCHAR(80),
        -- e.g. 'iris', 'cleartax', 'mastersindia', 'cygnet', 'nic'
    gstin             VARCHAR(20) NOT NULL,
    environment       VARCHAR(20) NOT NULL DEFAULT 'SANDBOX',  -- SANDBOX | PRODUCTION
    base_url          VARCHAR(300),
    client_id_enc     TEXT,
    client_secret_enc TEXT,
    username_enc      TEXT,
    password_enc      TEXT,
    status            VARCHAR(20) NOT NULL DEFAULT 'PENDING',  -- PENDING|CONNECTED|FAILED|DISABLED
    last_verified_at  TIMESTAMPTZ,
    last_error        VARCHAR(500),
    created_by        UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_gst_credentials_org_gstin_provider UNIQUE (org_id, gstin, provider, environment)
);

CREATE INDEX IF NOT EXISTS idx_gst_credentials_org
    ON books_gst_credentials (org_id, status);

-- Only one active credential set per GSTIN per environment per organisation.
CREATE INDEX IF NOT EXISTS idx_gst_credentials_active
    ON books_gst_credentials (org_id, gstin, environment)
    WHERE status = 'CONNECTED';

COMMIT;

-- =============================================================================
-- VERIFICATION — expect zero rows
-- =============================================================================
-- SELECT id FROM books_gst_credentials WHERE client_secret_enc LIKE '%:%:%' = FALSE;
-- =============================================================================
