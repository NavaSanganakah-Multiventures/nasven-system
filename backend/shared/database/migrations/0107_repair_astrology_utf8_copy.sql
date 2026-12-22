-- ==============================================================================
-- NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
-- Migration 0107: Repair UTF-8 Mojibake in Live Astrology Seed Copy
-- Additive/idempotent data repair (no schema change).
-- Fixes live DB rows seeded via non-UTF-8 client encoding where Hindi titles
-- and em-dashes rendered as Latin-1 mojibake (e.g. "à¤ªà¥...", "â€”").
-- ==============================================================================

BEGIN;

UPDATE astrology_consultation_services AS s
   SET title = v.title,
       subtitle = v.subtitle,
       updated_at = CURRENT_TIMESTAMP
  FROM (VALUES
    ('initial-callback', 'प्रारंभिक परामर्श अनुरोध (निःशुल्क)', 'अपनी जन्म-तिथि व प्रश्न दर्ज करें — हमारे आचार्य/टीम द्वारा प्रारंभिक मार्गदर्शन कॉल।'),
    ('kundli-vichar', 'संपूर्ण जन्मपत्रिका एवं दशा विचार', 'लग्न, नवग्रह स्थिति, विंशोत्तरी दशा एवं वर्तमान गोचर पर 30 मिनट का व्यक्तिगत परामर्श।'),
    ('vivah-muhurat', 'विवाह मिलान एवं मुहूर्त चयन', 'वर-वधु अष्टकूट मिलान, नाड़ी/भकूट परिहार तथा शुभ कार्य मुहूर्त विचार (30 मिनट)।'),
    ('deep-counsel', 'गहन करियर, व्यवसाय एवं वास्तु परामर्श', 'करियर, व्यवसाय, शिक्षा एवं समग्र वैदिक काल-चक्र पर 45 मिनट का विस्तृत सत्र।')
  ) AS v(slug, title, subtitle)
 WHERE s.slug = v.slug
   AND (s.title LIKE '%à¤%' OR s.subtitle LIKE '%à¤%' OR s.subtitle LIKE '%â€%');

UPDATE razorpay_plans
   SET description = REPLACE(description, 'â€”', '—')
 WHERE description LIKE '%â€”%';

COMMIT;
