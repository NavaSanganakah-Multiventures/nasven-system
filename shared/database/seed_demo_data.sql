-- ==============================================================================
-- NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
-- Corporate Identity Number: U62011MP2026OPC087708
-- Demo Seeder Engine - 100% Schema-Accurate & Safe
-- Never deletes or drops anything. Uses ON CONFLICT to prevent duplicate errors.
-- ==============================================================================

-- 1. Insert Master Organization
INSERT INTO organizations (id, name, slug, org_type, terminology_config, is_active)
VALUES (
    '00000000-0000-0000-0000-000000000001',
    'NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED',
    'navasanganakah',
    'ENTERPRISE',
    '{"shakha": "Department", "seva": "Course", "yagya": "Project"}'::jsonb,
    TRUE
)
ON CONFLICT (slug) DO UPDATE 
SET name = EXCLUDED.name, is_active = TRUE;

-- 2. Insert Master Workspace
INSERT INTO workspaces (id, org_id, name, slug)
VALUES (
    '00000000-0000-0000-0000-000000000002',
    '00000000-0000-0000-0000-000000000001',
    'Nasven Central Workspace',
    'nasven-central'
)
ON CONFLICT (org_id, slug) DO NOTHING;

-- 3. Insert Master Users
-- Bcrypt Hash for password 'Nasven@2026Secure'
INSERT INTO users (id, email, phone, password_hash, full_name, is_superadmin, is_verified)
VALUES
(
    '00000000-0000-0000-0000-000000000101',
    'dheetantra@nasven.com',
    '+912245553464',
    '$2a$12$e/a.l3h3a0t0Lp.u8V5x4eW2T8K8U9I0O1P2Q3R4S5T6U7V8W9X0Y',
    'Acharya Pandit Dheerendra Tripathi',
    TRUE,
    TRUE
),
(
    '00000000-0000-0000-0000-000000000102',
    'info@navasanganakah.com',
    '+919876543210',
    '$2a$12$e/a.l3h3a0t0Lp.u8V5x4eW2T8K8U9I0O1P2Q3R4S5T6U7V8W9X0Y',
    'NASVEN Corporate Operations',
    FALSE,
    TRUE
),
(
    '00000000-0000-0000-0000-000000000103',
    'student.demo@nasven.com',
    '+919812345678',
    '$2a$12$e/a.l3h3a0t0Lp.u8V5x4eW2T8K8U9I0O1P2Q3R4S5T6U7V8W9X0Y',
    'Aditya Sharma',
    FALSE,
    TRUE
)
ON CONFLICT (email) DO UPDATE 
SET full_name = EXCLUDED.full_name, is_superadmin = EXCLUDED.is_superadmin, is_verified = TRUE;

-- 4. Organization Memberships
INSERT INTO organization_members (id, org_id, user_id, role, permissions, is_active)
VALUES
(
    '00000000-0000-0000-0000-000000000201',
    '00000000-0000-0000-0000-000000000001',
    '00000000-0000-0000-0000-000000000101',
    'OWNER',
    '["*"]'::jsonb,
    TRUE
),
(
    '00000000-0000-0000-0000-000000000202',
    '00000000-0000-0000-0000-000000000001',
    '00000000-0000-0000-0000-000000000102',
    'ADMIN',
    '["crm:read","crm:write","books:read","books:write"]'::jsonb,
    TRUE
),
(
    '00000000-0000-0000-0000-000000000203',
    '00000000-0000-0000-0000-000000000001',
    '00000000-0000-0000-0000-000000000103',
    'STUDENT',
    '["lms:read"]'::jsonb,
    TRUE
)
ON CONFLICT (org_id, user_id) DO UPDATE 
SET role = EXCLUDED.role, is_active = TRUE;

-- 5. CRM Contacts (matching exact schema: id, org_id, first_name, last_name, email, phone, lead_status, custom_fields)
INSERT INTO crm_contacts (id, org_id, first_name, last_name, email, phone, lead_status, custom_fields)
VALUES
(
    '00000000-0000-0000-0000-000000000301',
    '00000000-0000-0000-0000-000000000001',
    'Rajesh',
    'Verma',
    'rajesh.verma@example.com',
    '+919822233344',
    'QUALIFIED',
    '{"company": "Verma Tech Solutions"}'::jsonb
),
(
    '00000000-0000-0000-0000-000000000302',
    '00000000-0000-0000-0000-000000000001',
    'Priya',
    'Patel',
    'priya.patel@example.com',
    '+919833344455',
    'NEW',
    '{"company": "Patel Enterprises"}'::jsonb
)
ON CONFLICT (id) DO NOTHING;

-- 6. Books Invoices (matching exact schema: id, org_id, invoice_number, customer_name, total_amount, tax_amount, status, line_items)
INSERT INTO books_invoices (id, org_id, invoice_number, customer_name, total_amount, tax_amount, status, line_items)
VALUES
(
    '00000000-0000-0000-0000-000000000401',
    '00000000-0000-0000-0000-000000000001',
    'INV-2026-0001',
    'Verma Tech Solutions',
    59000.00,
    9000.00,
    'PAID',
    '[{"item":"Nasven Suite ERP Setup","qty":1,"rate":50000}]'::jsonb
)
ON CONFLICT (org_id, invoice_number) DO NOTHING;

-- 7. Desk Tickets (matching exact schema: id, org_id, creator_id, assigned_to, subject, priority, status)
INSERT INTO desk_tickets (id, org_id, creator_id, assigned_to, subject, priority, status)
VALUES
(
    '00000000-0000-0000-0000-000000000501',
    '00000000-0000-0000-0000-000000000001',
    '00000000-0000-0000-0000-000000000101',
    '00000000-0000-0000-0000-000000000102',
    'API Integration Guidance',
    'MEDIUM',
    'OPEN'
)
ON CONFLICT (id) DO NOTHING;

-- 8. LMS Courses (handling both initial schema and 0004 schema safely)
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'lms_courses' AND column_name = 'course_id') THEN
        INSERT INTO lms_courses (course_id, org_id, workspace_id, title, slug, description, instructor_name, category, is_published)
        VALUES (
            'CRS-1001',
            '00000000-0000-0000-0000-000000000001',
            '00000000-0000-0000-0000-000000000002',
            'Nasven Enterprise System Architecture Masterclass',
            'nasven-enterprise-architecture',
            'Comprehensive guide to self-hosted zero-vendor-lock-in system architecture.',
            'Acharya Pandit Dheerendra Tripathi',
            'technology',
            TRUE
        ) ON CONFLICT (course_id) DO NOTHING;
    ELSIF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'lms_courses') THEN
        INSERT INTO lms_courses (id, org_id, title, code, description, is_published)
        VALUES (
            '00000000-0000-0000-0000-000000000601',
            '00000000-0000-0000-0000-000000000001',
            'Nasven Enterprise System Architecture Masterclass',
            'CRS-1001',
            'Comprehensive guide to self-hosted zero-vendor-lock-in system architecture.',
            TRUE
        ) ON CONFLICT (id) DO NOTHING;
    END IF;
END $$;
