-- ==============================================================================
-- NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
-- Migration 0053: Astrology Consultancy Services & Appointment Bookings
-- Rule 04 (additive only, org_id + composite index), Rule 09 (CRM/Razorpay mesh)
-- ==============================================================================

CREATE TABLE IF NOT EXISTS astrology_consultation_services (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    slug VARCHAR(80) NOT NULL,
    title VARCHAR(160) NOT NULL,
    subtitle TEXT,
    duration_minutes INTEGER NOT NULL DEFAULT 30 CHECK (duration_minutes >= 10),
    fee_paise BIGINT NOT NULL DEFAULT 0 CHECK (fee_paise >= 0),
    currency VARCHAR(10) NOT NULL DEFAULT 'INR',
    product_code VARCHAR(80),
    supported_modes TEXT[] NOT NULL DEFAULT ARRAY['video', 'call', 'in_person'],
    sort_order INTEGER NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_astro_consult_service_org_slug UNIQUE (org_id, slug)
);

CREATE TABLE IF NOT EXISTS astrology_appointments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    service_id UUID REFERENCES astrology_consultation_services(id) ON DELETE SET NULL,
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    crm_contact_id UUID REFERENCES crm_contacts(id) ON DELETE SET NULL,
    order_id UUID REFERENCES razorpay_orders(id) ON DELETE SET NULL,
    token VARCHAR(32) NOT NULL UNIQUE,
    client_name VARCHAR(150) NOT NULL,
    phone VARCHAR(30) NOT NULL,
    email VARCHAR(255),
    birth_date VARCHAR(20),
    birth_time VARCHAR(20),
    birth_place VARCHAR(160),
    latitude DOUBLE PRECISION,
    longitude DOUBLE PRECISION,
    timezone_offset DOUBLE PRECISION DEFAULT 5.5,
    topic VARCHAR(120) NOT NULL DEFAULT 'general',
    consultation_mode VARCHAR(20) NOT NULL DEFAULT 'call'
        CHECK (consultation_mode IN ('video', 'call', 'in_person')),
    preferred_date VARCHAR(20) NOT NULL,
    preferred_slot VARCHAR(40) NOT NULL,
    notes TEXT,
    fee_paise BIGINT NOT NULL DEFAULT 0 CHECK (fee_paise >= 0),
    currency VARCHAR(10) NOT NULL DEFAULT 'INR',
    payment_status VARCHAR(20) NOT NULL DEFAULT 'FREE'
        CHECK (payment_status IN ('FREE', 'PENDING', 'PAID', 'REFUNDED')),
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING'
        CHECK (status IN ('PENDING', 'CONFIRMED', 'COMPLETED', 'CANCELLED')),
    meeting_link TEXT,
    admin_notes TEXT,
    confirmed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_astro_consult_services_org
    ON astrology_consultation_services (org_id, is_active, sort_order);

CREATE INDEX IF NOT EXISTS idx_astro_appointments_org_created
    ON astrology_appointments (org_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_astro_appointments_user
    ON astrology_appointments (org_id, user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_astro_appointments_slot
    ON astrology_appointments (org_id, preferred_date, preferred_slot, status);

-- Seed default sellable consultation products for Razorpay checkout
INSERT INTO payment_products (product_code, name, description, product_kind, amount_paise, currency, status)
VALUES
    ('astro_consult_kundli', 'संपूर्ण जन्मपत्रिका एवं दशा परामर्श (30 मिनट)', 'जन्मपत्रिका, महादशा/अंतर्दशा व शास्त्रीय शोध आधारित आचार्य परामर्श।', 'astrology_consultation', 110000, 'INR', 'ACTIVE'),
    ('astro_consult_vivah', 'विवाह मिलान एवं मुहूर्त विचार (30 मिनट)', 'अष्टकूट मिलान, मांगलिक परिहार व शुभ विवाह मुहूर्त परामर्श।', 'astrology_consultation', 110000, 'INR', 'ACTIVE'),
    ('astro_consult_deep', 'गहन जीवन, करियर व वास्तु परामर्श (45 मिनट)', 'दीर्घकालिक करियर, व्यवसाय, शिक्षा एवं पारिवारिक विषयों का विस्तृत शास्त्रीय विचार।', 'astrology_consultation', 210000, 'INR', 'ACTIVE')
ON CONFLICT (product_code) DO NOTHING;

-- Deep-report product for astrology_report gate (additive; keeps consultation services intact)
INSERT INTO payment_products (product_code, name, description, product_kind, amount_paise, currency, status)
VALUES
    ('astro_deep_report', 'गहरा ज्योतिषीय विश्लेषण (Deep Report)', 'व्यक्तिगत जन्मपत्रिका विश्लेषण, दशा/अंतर्दशा रिपोर्ट, और उपाय सिफ़ारिशें।', 'astrology_report', 50000, 'INR', 'ACTIVE')
ON CONFLICT (product_code) DO NOTHING;

-- Seed default consultation services for the master organization
INSERT INTO astrology_consultation_services (
    org_id, slug, title, subtitle, duration_minutes, fee_paise, currency, product_code, supported_modes, sort_order
)
SELECT
    '00000000-0000-0000-0000-000000000001'::uuid,
    v.slug, v.title, v.subtitle, v.duration_minutes, v.fee_paise, 'INR', v.product_code, v.supported_modes, v.sort_order
FROM (VALUES
    ('initial-callback', 'प्रारंभिक परामर्श अनुरोध (निःशुल्क)', 'अपनी जन्म-तिथि व प्रश्न दर्ज करें — हमारे आचार्य/टीम द्वारा प्रारंभिक मार्गदर्शन कॉल।', 15, 0::bigint, NULL::varchar, ARRAY['call'], 1),
    ('kundli-vichar', 'संपूर्ण जन्मपत्रिका एवं दशा विचार', 'लग्न, नवग्रह स्थिति, विंशोत्तरी दशा एवं वर्तमान गोचर पर 30 मिनट का व्यक्तिगत परामर्श।', 30, 110000::bigint, 'astro_consult_kundli'::varchar, ARRAY['video', 'call', 'in_person'], 2),
    ('vivah-muhurat', 'विवाह मिलान एवं मुहूर्त चयन', 'वर-वधु अष्टकूट मिलान, नाड़ी/भकूट परिहार तथा शुभ कार्य मुहूर्त विचार (30 मिनट)।', 30, 110000::bigint, 'astro_consult_vivah'::varchar, ARRAY['video', 'call', 'in_person'], 3),
    ('deep-counsel', 'गहन करियर, व्यवसाय एवं वास्तु परामर्श', 'करियर, व्यवसाय, शिक्षा एवं समग्र वैदिक काल-चक्र पर 45 मिनट का विस्तृत सत्र।', 45, 210000::bigint, 'astro_consult_deep'::varchar, ARRAY['video', 'call', 'in_person'], 4)
) AS v(slug, title, subtitle, duration_minutes, fee_paise, product_code, supported_modes, sort_order)
WHERE EXISTS (
    SELECT 1 FROM organizations WHERE id = '00000000-0000-0000-0000-000000000001'::uuid
)
ON CONFLICT (org_id, slug) DO NOTHING;
