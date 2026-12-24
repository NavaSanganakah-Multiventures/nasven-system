-- 0106: Seed the one-time report separately from the immutable consultation migration.
-- Keep existing catalogue prices and intentional archival decisions.
INSERT INTO payment_products (product_code, name, description, product_kind, amount_paise, currency, status)
VALUES
    ('astro_deep_report', 'गहरा ज्योतिषीय विश्लेषण (Deep Report)', 'व्यक्तिगत जन्मपत्रिका विश्लेषण, दशा/अंतर्दशा रिपोर्ट, और ग्रह स्थिति का विवेचन।', 'astrology_report', 50000, 'INR', 'ACTIVE')
ON CONFLICT (product_code) DO NOTHING;
