-- ==============================================================================
-- NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
-- Migration 0059: Vedic Subscription Plan Catalog
-- Rule 04 (additive/rebrand): replaces the LMS-centric catalog vocabulary with
-- the approved Vedic catalog. Existing plan_ids are rebranded in place so live
-- subscriptions (including the Master Org lifetime subscription) survive.
-- Legacy LMS paid plans are deactivated, not deleted, so historical
-- organization_subscriptions rows keep their foreign keys.
-- ==============================================================================

-- 1. New plans default to the all-in-one Vedic scope.
ALTER TABLE subscription_plans ALTER COLUMN module_scope SET DEFAULT 'ALL_IN_ONE';

-- 2. Rebrand the existing free row in place (plan_id stays stable).
UPDATE subscription_plans
SET
    name = 'Vedic Community (Free)',
    slug = 'vedic-community-free',
    module_scope = 'ALL_IN_ONE',
    description = 'Vedic community access: daily panchang, foundational Jyotish insights and public Yagya Ashram readings.',
    price_monthly = 0.00,
    price_yearly = 0.00,
    max_users = 2,
    max_students = 50,
    max_courses = 2,
    max_storage_mb = 1024,
    features = '{"vedic_community": true, "astrology_basic": true, "astrology_api_access": false, "jyotish_pro": false, "jyotish_acharya": false, "yagya_public_site": false, "yagya_seva_management": false, "vedic_os_access": false, "vedic_os_enterprise": false, "custom_smtp_server": false, "all_modules_access": false}'::jsonb,
    is_active = TRUE,
    is_public = TRUE,
    sort_order = 1,
    updated_at = CURRENT_TIMESTAMP
WHERE plan_id = 'plan_lms_community_free';

-- 3. Deactivate the retired LMS paid plans. Rows are retained for history.
UPDATE subscription_plans
SET
    is_active = FALSE,
    is_public = FALSE,
    sort_order = CASE plan_id
        WHEN 'plan_lms_gurukul_pro' THEN 90
        ELSE 91
    END,
    updated_at = CURRENT_TIMESTAMP
WHERE plan_id IN ('plan_lms_gurukul_pro', 'plan_lms_school_enterprise');

-- 4. Rebrand the master suite in place. The Master Org subscription points at
--    this plan_id, so its lifetime entitlement survives the rename.
UPDATE subscription_plans
SET
    name = 'NASVEN Vedic Master Suite',
    slug = 'vedic-master-suite',
    module_scope = 'ALL_IN_ONE',
    description = 'Complete NASVEN Vedic suite: Jyotish Pro and Acharya, Yagya Seva, Vedic OS Enterprise and custom SMTP.',
    price_monthly = 9999.00,
    price_yearly = 99990.00,
    max_users = -1,
    max_students = -1,
    max_courses = -1,
    max_storage_mb = 102400,
    features = '{"vedic_community": true, "astrology_basic": true, "astrology_api_access": true, "jyotish_pro": true, "jyotish_acharya": true, "yagya_public_site": true, "yagya_seva_management": true, "vedic_os_access": true, "vedic_os_enterprise": true, "custom_smtp_server": true, "all_modules_access": true}'::jsonb,
    is_active = TRUE,
    is_public = TRUE,
    sort_order = 6,
    updated_at = CURRENT_TIMESTAMP
WHERE plan_id = 'plan_nasven_all_in_one_master';

-- 5. Insert the approved Vedic plans.
INSERT INTO subscription_plans (
    plan_id, name, slug, module_scope, description,
    price_monthly, price_yearly, max_users, max_students, max_courses,
    max_storage_mb, features, sort_order
) VALUES
(
    'plan_vedic_jyotish_pro', 'Jyotish Pro', 'jyotish-pro', 'ASTROLOGY',
    'Professional Jyotish workspace: kundli, shadbala, dasha, panchang and muhurta with API access.',
    999.00, 9990.00, 5, -1, -1, 10240,
    '{"vedic_community": true, "astrology_basic": true, "astrology_api_access": true, "jyotish_pro": true, "jyotish_acharya": false, "yagya_public_site": false, "yagya_seva_management": false, "vedic_os_access": false, "vedic_os_enterprise": false, "custom_smtp_server": false, "all_modules_access": false}'::jsonb,
    2
),
(
    'plan_vedic_jyotish_acharya', 'Jyotish Acharya', 'jyotish-acharya', 'ASTROLOGY',
    'Advanced Jyotish suite for acharyas: complete varga, ashtakavarga, Lal Kitab, BNN and priority consultation tools.',
    1999.00, 19990.00, 15, -1, -1, 51200,
    '{"vedic_community": true, "astrology_basic": true, "astrology_api_access": true, "jyotish_pro": true, "jyotish_acharya": true, "yagya_public_site": false, "yagya_seva_management": false, "vedic_os_access": false, "vedic_os_enterprise": false, "custom_smtp_server": false, "all_modules_access": false}'::jsonb,
    3
),
(
    'plan_vedic_yagya_seva', 'Yagya Seva', 'yagya-seva', 'YAGYA',
    'Yagya Ashram seva management: service catalog, sankalp scheduling and public yagya pages.',
    499.00, 4990.00, 5, -1, -1, 10240,
    '{"vedic_community": true, "astrology_basic": false, "astrology_api_access": false, "jyotish_pro": false, "jyotish_acharya": false, "yagya_public_site": true, "yagya_seva_management": true, "vedic_os_access": false, "vedic_os_enterprise": false, "custom_smtp_server": false, "all_modules_access": false}'::jsonb,
    4
),
(
    'plan_vedic_os_enterprise', 'Vedic OS Enterprise', 'vedic-os-enterprise', 'VEDIC_OS',
    'Enterprise Vedic OS: Jyotish, Yagya Ashram, governance modules and custom SMTP for institutions.',
    4999.00, 49990.00, 50, -1, -1, 102400,
    '{"vedic_community": true, "astrology_basic": true, "astrology_api_access": true, "jyotish_pro": true, "jyotish_acharya": false, "yagya_public_site": true, "yagya_seva_management": true, "vedic_os_access": true, "vedic_os_enterprise": true, "custom_smtp_server": true, "all_modules_access": false}'::jsonb,
    5
)
ON CONFLICT (plan_id) DO NOTHING;
