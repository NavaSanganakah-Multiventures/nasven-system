-- Migration: 0057_yagya_opc_compliance_content_sync.sql
-- Description: Updates yagya_services and yagya_testimonials seed rows to remove
-- medical cure, miracle, and outcome-guarantee phrasing per Rule 20 compliance.
-- Leaves yagya_donations table intact cleanly while POST /api/v1/yagya/donations returns 410 Gone.

UPDATE yagya_services
SET
  tagline = 'सूर्योदय-सूर्यास्त अनुशासन व सात्विक चेतना अभ्यास',
  description = 'सूर्योदय एवं सूर्यास्त के समय पारंपरिक वैदिक अग्निहोत्र विधि, मंत्रोच्चार एवं कुण्ड-ज्यामिति का शास्त्रीय परिचय।',
  benefits = '["गृह में सकारात्मक सात्विक वातावरण की भावना", "दैनिक अनुशासन एवं प्रकृति-कृतज्ञता बोध", "मानसिक शांति व एकाग्रता अभ्यास"]'::jsonb,
  updated_at = CURRENT_TIMESTAMP
WHERE id = 'agnihotra';

UPDATE yagya_services
SET
  name = 'महामृत्युंजय मंत्र अनुष्ठान',
  tagline = 'वैदिक रुद्र मंत्र एवं आध्यात्मिक संबल अध्ययन विधान',
  description = 'भगवान शिव के महामृत्युंजय मंत्र के सवा लाख या एकादश सहस्र जप एवं वैदिक आहुति विधि का शास्त्रीय विधान।',
  benefits = '["मानसिक धैर्य एवं आंतरिक संबल", "वैदिक शिव-संकल्प मंत्र अनुशीलन", "सात्विक आध्यात्मिक जीवनशैली प्रेरणा"]'::jsonb,
  updated_at = CURRENT_TIMESTAMP
WHERE id = 'mahamrityunjaya';

UPDATE yagya_services
SET
  name = 'नवग्रह शांति एवं खगोल अध्ययन',
  tagline = 'नवग्रह वैदिक मंत्र परंपरा एवं अनुकूल आचरण',
  description = 'सूर्य से लेकर केतु तक नौ खगोलीय पिंडों के वैदिक स्तवन व परंपरागत समिधा-आहुति विधान का परिचय।',
  benefits = '["खगोलीय दशा चक्र का शास्त्रीय बोध", "नियमित कर्म व आजीविका अनुशासन", "पारिवारिक सुख व सौहार्द भावना"]'::jsonb,
  updated_at = CURRENT_TIMESTAMP
WHERE id = 'navgrah';

UPDATE yagya_services
SET
  name = 'गायत्री महामंत्र एवं स्वाध्याय',
  description = 'वेदमाता गायत्री के पावन मंत्रों द्वारा आत्मशुद्धि, संस्कार एवं ज्ञान की प्राप्ति का वैदिक अध्ययन।',
  benefits = '["बुद्धि एवं विवेक का परिष्कार", "संस्कार एवं सात्विक वृत्ति का विकास", "आत्मिक ऊर्जा व आत्मबल संवर्धन"]'::jsonb,
  samagri = 'कमलगट्टा, केसर, अष्टगंध, गोघृत',
  updated_at = CURRENT_TIMESTAMP
WHERE id = 'gayatri';

UPDATE yagya_services
SET
  name = 'एकादश रुद्राभिषेक विधान',
  tagline = 'रुद्राष्टाध्यायी पाठ एवं आध्यात्मिक शांति अभ्यास',
  description = 'शुक्ल यजुर्वेद की रुद्राष्टाध्यायी के मन्त्रोच्चार एवं पारंपरिक अभिषेक क्रम का शास्त्रीय परिचय।',
  benefits = '["भय एवं मानसिक अस्थिरता से विराम", "सकारात्मक संकल्प-शक्ति का विकास", "वैदिक शिवोपासना परंपरा का बोध"]'::jsonb,
  updated_at = CURRENT_TIMESTAMP
WHERE id = 'rudrabhishek';

UPDATE yagya_services
SET
  name = 'पितृ तर्पण एवं कृतज्ञता विधान',
  tagline = 'पूर्वज स्मरण, तर्पण एवं कुल-परंपरा संस्कार',
  description = 'वैदिक पितृ-तर्पण, श्राद्ध संस्कार तथा पूर्वजों के प्रति कृतज्ञता व्यक्त करने की शास्त्रीय पद्धति।',
  benefits = '["पितृ परंपरा के प्रति कृतज्ञता बोध", "पारिवारिक एकता एवं संस्कार संरक्षण", "गृह-सौहार्द की भावना"]'::jsonb,
  updated_at = CURRENT_TIMESTAMP
WHERE id = 'pitrushanti';

UPDATE yagya_services
SET
  name = 'श्री सूक्त एवं धर्मयुक्त पुरुषार्थ',
  tagline = 'ऋग्वैदिक श्री सूक्त स्वाध्याय एवं सात्विक समृद्धि भाव',
  description = 'ऋग्वैदिक श्री सूक्त एवं कनकधारा स्तोत्र के दार्शनिक अर्थ तथा धर्मसम्मत उद्यम-भावना का अध्ययन।',
  benefits = '["सकारात्मक कार्य-निष्ठा व संयम", "आर्थिक अनुशासन एवं मानसिक स्पष्टता", "गृह में सौहार्द व मंगल भावना"]'::jsonb,
  samagri = 'कमल पुष्प, मखाना, श्वेत तिल, केसर, शुद्ध गोघृत',
  updated_at = CURRENT_TIMESTAMP
WHERE id = 'lakshmi';

UPDATE yagya_services
SET
  name = 'दुर्गा सप्तशती परायण विधान',
  tagline = '७०० श्लोकों का पारंपरिक पाठ एवं राष्ट्र-मंगल भावना',
  description = 'मार्कण्डेय पुराण के दुर्गा सप्तशती पाठ क्रम, उच्चारण नियम एवं आध्यात्मिक शक्ति-साधना का परिचय।',
  benefits = '["साहस, विवेक एवं मानसिक संतुलन", "सामाजिक सद्भाव एवं संयम", "आध्यात्मिक अनुशासन एवं संकल्प बल"]'::jsonb,
  updated_at = CURRENT_TIMESTAMP
WHERE id = 'chandi';

UPDATE yagya_testimonials
SET
  yagya_name = 'महामृत्युंजय मंत्र स्वाध्याय',
  quote = 'कठिन पारिवारिक परिस्थितियों के समय आश्रम के आचार्यों से महामृत्युंजय मंत्र के शुद्ध उच्चारण और संकल्प-ध्यान का मार्गदर्शन मिला। नियमित स्वाध्याय से मन को गहरा धैर्य व आत्मबल प्राप्त हुआ।',
  impact = 'आध्यात्मिक धैर्य व शांति'
WHERE name = 'डॉ. आलोक शर्मा'
  AND (quote LIKE '%चमत्कार%' OR quote LIKE '%गंभीर स्वास्थ्य%' OR impact LIKE '%आरोग्य%');

UPDATE yagya_testimonials
SET
  quote = 'यहाँ से सूर्योदय-सूर्यास्त की अग्निहोत्र विधि सीखकर हमने घर में प्रातः-सायं १० मिनट का नियम प्रारंभ किया। घर में अनुशासन, बच्चों में एकाग्रता एवं शांत वातावरण का सुंदर अनुभव होता है।',
  impact = 'दैनिक अनुशासन व शांति'
WHERE name = 'श्रीमती मीनाक्षी दुबे'
  AND quote LIKE '%तनावमुक्त%';

UPDATE yagya_testimonials
SET
  is_approved = false
WHERE is_approved = true
  AND (
    quote LIKE '%चमत्कार%'
    OR quote LIKE '%ऋण%'
    OR quote LIKE '%संतान सुख%'
    OR impact LIKE '%ऋण मुक्ति%'
  );
