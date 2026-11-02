-- Migration: 0021_yagya_ashram_core.sql
-- Description: Sovereign Yagya Ashram core database schema (services, sankalps, donations, testimonials)

CREATE TABLE IF NOT EXISTS yagya_services (
  id VARCHAR(64) PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  tagline TEXT NOT NULL,
  category VARCHAR(32) NOT NULL DEFAULT 'daily',
  shloka TEXT NOT NULL,
  description TEXT NOT NULL,
  benefits JSONB NOT NULL DEFAULT '[]'::jsonb,
  samagri TEXT NOT NULL,
  dakshina NUMERIC(10,2) NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS yagya_sankalps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  token VARCHAR(64) UNIQUE NOT NULL,
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  full_name VARCHAR(255) NOT NULL,
  parent_name VARCHAR(255) NOT NULL,
  gotra VARCHAR(100) NOT NULL,
  nakshatra VARCHAR(100),
  rashi VARCHAR(100),
  yagya_id VARCHAR(64) REFERENCES yagya_services(id) ON DELETE RESTRICT,
  sankalp_date DATE NOT NULL,
  phone VARCHAR(50) NOT NULL,
  purpose TEXT,
  address TEXT,
  status VARCHAR(32) NOT NULL DEFAULT 'REGISTERED',
  prasad_tracking_id VARCHAR(100),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS yagya_donations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  token VARCHAR(64) UNIQUE NOT NULL,
  donor_name VARCHAR(255) NOT NULL,
  donor_phone VARCHAR(50),
  donor_email VARCHAR(255),
  amount NUMERIC(12,2) NOT NULL,
  seva_type VARCHAR(100) NOT NULL,
  payment_method VARCHAR(50) NOT NULL DEFAULT 'UPI',
  payment_status VARCHAR(32) NOT NULL DEFAULT 'PLEDGED',
  utr_number VARCHAR(100),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS yagya_testimonials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(255) NOT NULL,
  location VARCHAR(255) NOT NULL,
  yagya_name VARCHAR(255) NOT NULL,
  quote TEXT NOT NULL,
  impact VARCHAR(255) NOT NULL,
  rating INT NOT NULL DEFAULT 5,
  is_approved BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_yagya_sankalps_status_created ON yagya_sankalps(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_yagya_sankalps_phone ON yagya_sankalps(phone);
CREATE INDEX IF NOT EXISTS idx_yagya_services_cat_order ON yagya_services(category, sort_order ASC);

-- Seed Initial Vedic Yagya Services
INSERT INTO yagya_services (id, name, tagline, category, shloka, description, benefits, samagri, dakshina, sort_order)
VALUES
(
  'agnihotra',
  'नित्य दैनिक अग्निहोत्र',
  'गृह-शांति व पर्यावरण शुद्धि का श्रेष्ठतम साधन',
  'daily',
  'अग्नये स्वाहा इदं अग्नये न मम। प्रजापतये स्वाहा इदं प्रजापतये न मम॥',
  'सूर्योदय एवं सूर्यास्त के समय गाय के शुद्ध घृत, अक्षत एवं समिधा द्वारा संपन्न वैदिक हविष्य।',
  '["गृह में सकारात्मक ऊर्जा का संचार", "वातावरण से विषाक्तता का नाश", "मानसिक शांति व तनाव मुक्ति"]'::jsonb,
  'देशी गाय का घृत, पलाश/आम की समिधा, अक्षत, गुग्गल',
  501.00,
  1
),
(
  'mahamrityunjaya',
  'महामृत्युंजय महायज्ञ',
  'असाध्य रोग निवारण व दीर्घायु प्रदायक अनुष्ठान',
  'health',
  'त्र्यम्बकं यजामहे सुगन्धिं पुष्टिवर्धनम्। उर्वारुकमिव बन्धनान्मृत्योर्मुक्षीय मामृतात्॥',
  'भगवान शिव के महामृत्युंजय मंत्र के सवा लाख या एकादश सहस्र जप के साथ पूर्ण आहुति महायज्ञ।',
  '["अकाल मृत्यु भय से मुक्ति", "गंभीर व्याधि एवं रोगों में शांति", "स्वास्थ्य एवं जीवन-शक्ति में वृद्धि"]'::jsonb,
  'दूर्वा, गिलोय, काले तिल, शुद्ध घृत, बेलपत्र',
  2100.00,
  2
),
(
  'navgrah',
  'नवग्रह शांति महायज्ञ',
  'ग्रह दोष निवारण व जीवन में अनुकूलता',
  'graha',
  'ब्रह्मा मुरारिस्त्रिपुरान्तकारी भानुः शशी भूमिसुतो बुधश्च। गुरुश्च शुक्रः शनिराहुकेतवः...',
  'सूर्य से लेकर केतु तक नौ ग्रहों की प्रसन्नता हेतु वैदिक मंत्रों से समिधा व हविष्य आहुति।',
  '["दशा-अंतर्दशा के कुप्रभावों से मुक्ति", "व्यापार व आजीविका में उन्नति", "पारिवारिक सुख व सौहार्द"]'::jsonb,
  'अर्क, ढाक, खैर, अपामार्ग, पीपल, शमी समिधा',
  1100.00,
  3
),
(
  'gayatri',
  'गायत्री महायज्ञ एवं दीक्षा',
  'मेधा, आत्मबल एवं दिव्य चेतना का जागरण',
  'daily',
  'ॐ भूर्भुवः स्वः तत्सवितुर्वरेण्यं भर्गो देवस्य धीमहि धियो यो नः प्रचोदयात्॥',
  'वेदमाता गायत्री के पावन मंत्रों द्वारा आत्मशुद्धि, संस्कार एवं ज्ञान की प्राप्ति का महायज्ञ।',
  '["बुद्धि एवं विवेक का परिष्कार", "पापों एवं कुसंस्कारों का क्षय", "आत्मिक ऊर्जा व आत्मबल संवर्धन"]'::jsonb,
  'कमलगट्टा, केसर, कस्तूरी, अष्टगंध, गोघृत',
  1100.00,
  4
),
(
  'rudrabhishek',
  'एकादश रुद्राभिषेक व यज्ञ',
  'महादेव की कृपा से सर्व-बाधा विमुक्ति',
  'health',
  'नमस्ते रुद्र मन्यव उतो त इषवे नमः। बाहुभ्यामुत ते नमः॥',
  'रुद्राष्टाध्यायी के वैदिक मन्त्रोच्चार सहित पञ्चामृत अभिषेक एवं महारुद्र आहुति क्रम।',
  '["सर्व शत्रु व भय का शमन", "मनोवांछित कामनाओं की पूर्ति", "अलौकिक शिवानुग्रह की प्राप्ति"]'::jsonb,
  'दुग्ध, मधु, इक्षुरस, भस्म, श्वेत चंदन',
  2100.00,
  5
),
(
  'pitrushanti',
  'पितृ शांति एवं कालसर्प यज्ञ',
  'पूर्वजों का आशीर्वाद एवं कुल-वंश वृद्धि',
  'graha',
  'ॐ देवताभ्यः पितृभ्यश्च महायोगिभ्य एव च। नमः स्वाहायै स्वधायै नित्यमेव नमो नमः॥',
  'पितृ ऋण मुक्ति, अतृप्त आत्माओं की सद्गति एवं कालसर्प दोष शमन हेतु विशेष विधि-विधान।',
  '["पितरों का दिव्य आशीष", "संतान एवं वंश वृद्धि में आने वाली बाधाओं का शमन", "गृह-क्लेश की समाप्ति"]'::jsonb,
  'जौ, काले तिल, कुश, दक्षिणाभिमुख आहुति द्रव्य',
  2100.00,
  6
),
(
  'lakshmi',
  'श्री सूक्त एवं कनकधारा लक्ष्मी महायज्ञ',
  'स्थिर लक्ष्मी, व्यापार-वृद्धि एवं दारिद्रय नाश',
  'wealth',
  'ॐ हिरण्यवर्णां हरिणीं सुवर्णरजतस्रजाम्। चन्द्रां हिरण्मयीं लक्ष्मीं जातवेदो म आवह॥',
  'ऋग्वैदिक श्री सूक्त एवं कनकधारा स्तोत्र द्वारा महालक्ष्मी एवं कुबेर की आराधना।',
  '["व्यापार में अप्रत्याशित लाभ", "ऋण-मुक्ति एवं धन संचय", "गृह में ऐश्वर्य व मंगल का वास"]'::jsonb,
  'कमल पुष्प, मखाना, खीर, श्वेत तिल, केसर, शुद्ध गोघृत',
  3100.00,
  7
),
(
  'chandi',
  'दुर्गा शतचंडी महायज्ञ',
  'दुर्गा सप्तशती संपुट पाठ सहित सर्व-कष्ट निवारण',
  'wealth',
  'सर्वमङ्गलमाङ्गल्ये शिवे सर्वार्थसाधिके। शरण्ये त्र्यम्बके गौरि नारायणि नमोऽस्तु ते॥',
  'आदिशक्ति भगवती के ७०० श्लोकों के संपुट आहुति सहित राष्ट्र एवं कुल कल्याण महायज्ञ।',
  '["असाध्य संकटों से तत्काल मुक्ति", "मुकदमे व विवादों में विजय", "सर्वतोभावेन रक्षा कवच"]'::jsonb,
  'लाल चंदन, जायफल, जावित्री, लौंग, सुपाड़ी, रक्त पुष्प',
  5100.00,
  8
)
ON CONFLICT (id) DO NOTHING;

-- Seed Initial Verified Devotee Testimonials
INSERT INTO yagya_testimonials (name, location, yagya_name, quote, impact, rating)
VALUES
(
  'डॉ. आलोक शर्मा',
  'भोपाल, म.प्र.',
  'महामृत्युंजय महायज्ञ',
  'मेरे पूज्य पिताजी गंभीर स्वास्थ्य संकट में थे। आश्रम के आचार्यों द्वारा विधिपूर्वक सवा लाख महामृत्युंजय जप एवं दशांश हवन कराया गया। डॉक्टरों के आश्चर्य के बीच पिताजी स्वस्थ हुए। यह केवल भगवान शिव और पावन यज्ञ का प्रत्यक्ष चमत्कार है।',
  'आरोग्य एवं दीर्घायु लाभ',
  5
),
(
  'श्रीमती मीनाक्षी दुबे',
  'इंदौर, म.प्र.',
  'नित्य दैनिक अग्निहोत्र',
  'आश्रम से प्रेरणा लेकर हमने घर में नित्य प्रातः-सायं अग्निहोत्र प्रारंभ किया। केवल दो माह में घर का वातावरण पूर्णतः तनावमुक्त हो गया। बच्चों की एकाग्रता बढ़ी और गृह में अप्रतिम शांति का अनुभव हो रहा है।',
  'गृह-शांति व सकारात्मक ऊर्जा',
  5
),
(
  'श्री राजेश पाटीदार',
  'उज्जैन, म.प्र.',
  'श्री सूक्त एवं नवग्रह यज्ञ',
  'व्यापार में निरंतर आ रही अप्रत्याशित बाधाएं एवं भारी ऋण से हम व्यथित थे। आश्रम में श्री सूक्त महालक्ष्मी यज्ञ संपन्न होने के कुछ ही सप्ताह बाद बंद पड़े मार्ग खुल गए। आचार्यों की निष्ठा और शुद्धता अतुलनीय है।',
  'व्यापार वृद्धि एवं ऋण मुक्ति',
  5
),
(
  'श्री देवेन्द्र जोशी',
  'दिल्ली',
  'पितृ शांति एवं कालसर्प यज्ञ',
  'अनेक वर्षों से परिवार में अकारण क्लेश और कार्य में अवरोध बना हुआ था। आश्रम में शास्त्रोक्त विधि से पितृ शांति अनुष्ठान कराया। अब परिवार में सुख-शांति है और संतान सुख की प्राप्ति हुई है। आश्रम को कोटिशः प्रणाम।',
  'पितृ दोष शमन व कुल अभ्युदय',
  5
)
ON CONFLICT DO NOTHING;
