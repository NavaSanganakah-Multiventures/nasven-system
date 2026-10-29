-- ==============================================================================
-- Migration: 0012_school_scholar_register_and_tc.sql
-- Description: Indian School Scholar Register (दाखिल-खारिज पंजी) & TC Engine
-- Compliant with CBSE, State Boards, and UDISE+ Standards
-- ==============================================================================

-- 1. Scholar Register Master (दाखिल-खारिज पंजी)
CREATE TABLE IF NOT EXISTS lms_scholar_register (
    scholar_id VARCHAR(64) PRIMARY KEY,
    org_id VARCHAR(64) NOT NULL,
    student_id VARCHAR(64), -- Optional link to online users(id)
    scholar_number VARCHAR(64) NOT NULL, -- Sequential SR / GR No (e.g. SR-2026-0001)
    udise_pen_number VARCHAR(32), -- 11-Digit UDISE+ Permanent Education Number
    samagra_id VARCHAR(32), -- MP/State Student ID
    family_id VARCHAR(32), -- State Family ID
    aadhar_number VARCHAR(32), -- 12-Digit UIDAI
    first_name VARCHAR(128) NOT NULL,
    last_name VARCHAR(128),
    father_name VARCHAR(128) NOT NULL,
    father_occupation VARCHAR(128),
    mother_name VARCHAR(128) NOT NULL,
    mother_occupation VARCHAR(128),
    date_of_birth DATE NOT NULL,
    dob_in_words VARCHAR(255),
    gender VARCHAR(16) NOT NULL DEFAULT 'MALE',
    category VARCHAR(32) NOT NULL DEFAULT 'GENERAL', -- GENERAL, OBC, SC, ST, EWS
    religion VARCHAR(64) DEFAULT 'Hindu',
    nationality VARCHAR(64) NOT NULL DEFAULT 'Indian',
    admission_date DATE NOT NULL DEFAULT CURRENT_DATE,
    admission_class VARCHAR(64) NOT NULL,
    current_class VARCHAR(64) NOT NULL,
    current_batch_id VARCHAR(64) REFERENCES lms_batches(batch_id) ON DELETE SET NULL,
    previous_school_name VARCHAR(255),
    previous_tc_number VARCHAR(64),
    permanent_address TEXT,
    local_address TEXT,
    contact_phone VARCHAR(20) NOT NULL,
    status VARCHAR(32) NOT NULL DEFAULT 'STUDYING', -- STUDYING, TC_ISSUED, STRUCK_OFF, ALUMNI
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_scholar_org_number UNIQUE (org_id, scholar_number)
);

CREATE INDEX IF NOT EXISTS idx_scholar_org_number 
  ON lms_scholar_register (org_id, scholar_number);

CREATE INDEX IF NOT EXISTS idx_scholar_org_status 
  ON lms_scholar_register (org_id, status, current_class);

CREATE INDEX IF NOT EXISTS idx_scholar_pen 
  ON lms_scholar_register (udise_pen_number);

CREATE INDEX IF NOT EXISTS idx_scholar_samagra 
  ON lms_scholar_register (samagra_id);

-- 2. Transfer Certificates Master (स्थानांतरण प्रमाण पत्र)
CREATE TABLE IF NOT EXISTS lms_transfer_certificates (
    tc_id VARCHAR(64) PRIMARY KEY,
    org_id VARCHAR(64) NOT NULL,
    scholar_id VARCHAR(64) NOT NULL REFERENCES lms_scholar_register(scholar_id) ON DELETE RESTRICT,
    tc_number VARCHAR(64) NOT NULL, -- e.g. TC/2026/001
    book_number VARCHAR(64) DEFAULT '01',
    application_date DATE NOT NULL DEFAULT CURRENT_DATE,
    issue_date DATE NOT NULL DEFAULT CURRENT_DATE,
    date_of_leaving DATE NOT NULL DEFAULT CURRENT_DATE,
    reason_for_leaving TEXT NOT NULL,
    last_class_studied VARCHAR(64) NOT NULL,
    last_exam_status VARCHAR(64) NOT NULL DEFAULT 'PASSED', -- PASSED, FAILED, DETAINED
    is_dues_cleared BOOLEAN NOT NULL DEFAULT TRUE,
    total_working_days INTEGER DEFAULT 220,
    total_present_days INTEGER DEFAULT 205,
    conduct_and_character VARCHAR(64) NOT NULL DEFAULT 'Good',
    general_remarks TEXT,
    status VARCHAR(32) NOT NULL DEFAULT 'ISSUED', -- APPLIED, APPROVED, ISSUED, CANCELLED
    verification_hash VARCHAR(128) NOT NULL, -- SHA-256 Hash for QR verification
    issued_by_user_id VARCHAR(64),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_tc_org_number UNIQUE (org_id, tc_number)
);

CREATE INDEX IF NOT EXISTS idx_tc_org_number 
  ON lms_transfer_certificates (org_id, tc_number);

CREATE INDEX IF NOT EXISTS idx_tc_scholar 
  ON lms_transfer_certificates (scholar_id);

CREATE INDEX IF NOT EXISTS idx_tc_verification 
  ON lms_transfer_certificates (verification_hash);

-- 3. Institutional Student Certificates (Character, Bonafide, Fee)
CREATE TABLE IF NOT EXISTS lms_student_certificates (
    certificate_id VARCHAR(64) PRIMARY KEY,
    org_id VARCHAR(64) NOT NULL,
    scholar_id VARCHAR(64) NOT NULL REFERENCES lms_scholar_register(scholar_id) ON DELETE CASCADE,
    certificate_type VARCHAR(64) NOT NULL, -- CHARACTER, BONAFIDE, FEE_STRUCTURE
    certificate_number VARCHAR(64) NOT NULL,
    issue_date DATE NOT NULL DEFAULT CURRENT_DATE,
    purpose TEXT,
    verification_hash VARCHAR(128) NOT NULL,
    issued_by_user_id VARCHAR(64),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_cert_org_number UNIQUE (org_id, certificate_number)
);

CREATE INDEX IF NOT EXISTS idx_cert_org_type 
  ON lms_student_certificates (org_id, certificate_type, issue_date DESC);
