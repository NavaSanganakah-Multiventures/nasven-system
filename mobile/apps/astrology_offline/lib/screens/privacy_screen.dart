// गोपनीयता नीति — the app's own policy, readable with the phone in flight mode.
//
// The authoritative version is the page published on the website; this screen
// carries the same points in Hindi so the astrologer (and a Play reviewer) can
// read them inside the app without a network.

import 'package:flutter/material.dart';

import '../theme/app_theme.dart';
import '../theme/design_tokens.dart';

class PrivacyScreen extends StatelessWidget {
  const PrivacyScreen({super.key});

  static const List<_PolicySection> _sections = <_PolicySection>[
    _PolicySection(
      '1. यह नीति किस ऐप के लिए है',
      <String>[
        'यह NASVEN ज्योतिष (ऑफ़लाइन) Android ऐप के लिए है — पैकेज com.nasven.nasven_astrology_offline।',
        'ऐप बिना इंटरनेट चलता है और इसके लिए हमारा कोई सर्वर नहीं है, इसलिए यह नीति वेबसाइट की नीति से अलग लिखी गई है।',
      ],
    ),
    _PolicySection(
      '2. हम क्या नहीं करते',
      <String>[
        'ऐप में कोई खाता, लॉगिन, सदस्यता जाँच या क्लाउड सिंक नहीं है। कोई विज्ञापन, एनालिटिक्स, क्रैश रिपोर्टिंग या ट्रैकिंग SDK नहीं है।',
        'ऐप का release बिल्ड Android की INTERNET अनुमति नहीं माँगता, यानी वह डेटा कहीं भेज ही नहीं सकता। केवल आंतरिक परीक्षण बिल्ड में यह अनुमति होती है (डेवलपर डिबगिंग के लिए)।',
        'इसलिए ऐप के ज़रिए हम कोई व्यक्तिगत डेटा एकत्र नहीं करते और किसी से साझा नहीं करते। Play Store के Data safety फ़ॉर्म में यही भरा गया है: कोई डेटा एकत्र नहीं, कोई साझा नहीं।',
      ],
    ),
    _PolicySection(
      '3. आपके फ़ोन में क्या रहता है',
      <String>[
        'आपकी प्रोफ़ाइल (नाम, संस्थान, दूरभाष, ईमेल, पता), जातकों के विवरण (नाम, पिता का नाम, जन्म तिथि, समय, स्थान, अक्षांश, रेखांश, टाइम ज़ोन), उनसे बनी कुण्डलियाँ, परामर्श टिप्पणियाँ, स्मरण और रिपोर्ट।',
        'यह सब ऐप की निजी स्टोरेज में आपके फ़ोन में ही रहता है और केवल कुण्डली, पंचांग, दशा व गोचर दिखाने के लिए इस्तेमाल होता है। कुछ भी अपलोड नहीं होता।',
        'यह डेटा हमारा नहीं, आपका पेशेवर रिकॉर्ड है। हम इसके Data Fiduciary नहीं हैं।',
      ],
    ),
    _PolicySection(
      '4. जातकों का डेटा — ज़िम्मेदारी आपकी',
      <String>[
        'जन्म विवरण जातक का है। DPDP अधिनियम, 2023 के तहत उसे क्यों और कैसे रखा जा रहा है, यह तय करने वाले आप हैं — यानी आप Data Fiduciary हैं — और उसके लिए वैध आधार (सामान्यतः जातक की सहमति) आपको लेना है।',
        'जातक को बताएँ कि उसका विवरण आपके फ़ोन में रखा जा रहा है, क्यों, और सुधार या मिटाने के लिए वह कैसे कह सकता है।',
        'हम यह डेटा देख, वापस या मिटा नहीं सकते — वह हमारे पास आता ही नहीं।',
      ],
    ),
    _PolicySection(
      '5. बैकअप',
      <String>[
        'ऐप से एन्क्रिप्टेड बैकअप फ़ाइल बनाई जा सकती है। पासफ़्रेज़ आप चुनते हैं; वह कहीं सहेजा या भेजा नहीं जाता। पासफ़्रेज़ खो जाने पर बैकअप कोई नहीं खोल सकता — हम भी नहीं।',
        'बैकअप फ़ाइल कहाँ रखें (मेमोरी कार्ड, क्लाउड ड्राइव, लैपटॉप) और उसकी सुरक्षा कैसे करें, यह आपका निर्णय है।',
      ],
    ),
    _PolicySection(
      '6. अनुमतियाँ',
      <String>[
        'सूचनाएँ: आपके सेट किए स्मरण (जन्मदिन, वर्षगाँठ, फ़ॉलो-अप) दिखाने के लिए। यह पूरी तरह स्थानीय है।',
        'रीस्टार्ट के बाद चलना: फ़ोन बंद-चालू होने पर स्मरण बने रहें, इसके लिए।',
        'लोकेशन: नहीं माँगी जाती। शहर, अक्षांश, रेखांश और टाइम ज़ोन ऐप में बंडल शहर-सूची से आते हैं।',
      ],
    ),
    _PolicySection(
      '7. कब तक रखा जाता है, और मिटाना कैसे है',
      <String>[
        'डेटा तब तक फ़ोन में रहता है जब तक आप ऐप में रिकॉर्ड न मिटाएँ या ऐप अनइंस्टॉल न करें। अनइंस्टॉल करने पर ऐप का डेटाबेस और सेटिंग्स हट जाती हैं।',
        'आपके निर्यात किए बैकअप फ़ाइलें अनइंस्टॉल से नहीं हटतीं — उन्हें जहाँ रखा है वहाँ से मिटाएँ।',
      ],
    ),
    _PolicySection(
      '8. सुरक्षा',
      <String>[
        'ऐप का डेटाबेस Android की निजी ऐप स्टोरेज में रहता है, जिसे दूसरे ऐप पढ़ नहीं सकते। बैकअप आपके पासफ़्रेज़ से एन्क्रिप्ट रहते हैं।',
        'फ़ोन पर स्क्रीन लॉक रखें — खुला फ़ोन जिसके हाथ लगे, वह आपके जातक रिकॉर्ड पढ़ सकता है। जिस डिवाइस पर हमारा नियंत्रण नहीं, उसकी सुरक्षा हम नहीं दे सकते।',
      ],
    ),
    _PolicySection(
      '9. बच्चे',
      <String>[
        'यह ऐप ज्योतिषी के पेशेवर उपयोग के लिए है, बच्चों के लिए नहीं।',
        'माता-पिता के कहने पर ज्योतिषी बच्चे की कुण्डली बना सकते हैं; वह रिकॉर्ड ज्योतिषी का है और उस पर माता-पिता की सहमति लागू होती है।',
      ],
    ),
    _PolicySection(
      '10. आपके अधिकार और शिकायत',
      <String>[
        'ऐप में जो डेटा है, उसे देखने, सुधारने या मिटाने का अनुरोध उस ज्योतिषी से करें जिसने वह दर्ज किया है। जो डेटा हमारे पास ही नहीं आता, उस पर हम कार्रवाई नहीं कर सकते।',
        'नीति से जुड़े किसी प्रश्न के लिए कंपनी के Grievance Officer से संपर्क करें (संपर्क विवरण वेबसाइट की गोपनीयता नीति में हैं)। आप Data Protection Board of India में भी शिकायत कर सकते हैं।',
      ],
    ),
    _PolicySection(
      '11. नीति में बदलाव',
      <String>[
        'हर संस्करण पर प्रभावी तिथि अंकित रहती है। भविष्य में यदि कोई सुविधा नेटवर्क माँगे (जैसे वैकल्पिक क्लाउड बैकअप), तो वह रिलीज़ से पहले यह नीति और Play Store विवरण अद्यतन किए जाएँगे।',
      ],
    ),
  ];

  @override
  Widget build(BuildContext context) {
    final ColorScheme colors = Theme.of(context).colorScheme;

    return Scaffold(
      appBar: AppBar(title: const Text('गोपनीयता नीति')),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(AppSpace.md, AppSpace.sm, AppSpace.md, AppSpace.xxl),
        children: <Widget>[
          Card(
            child: Padding(
              padding: const EdgeInsets.all(AppSpace.md),
              child: Row(
                children: <Widget>[
                  Icon(Icons.lock_outline, size: 20, color: colors.tertiary),
                  const SizedBox(width: AppSpace.sm),
                  Expanded(
                    child: Text(
                      'यह ऐप पूरी तरह ऑफ़लाइन है — आपका और आपके जातकों का डेटा '
                      'आपके फ़ोन से बाहर नहीं जाता।',
                      style: AppType.text.bodySmall?.copyWith(color: colors.onSurfaceVariant),
                    ),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: AppSpace.sm),
          for (final _PolicySection section in _sections) ...<Widget>[
            Padding(
              padding: const EdgeInsets.only(top: AppSpace.md, bottom: AppSpace.xxs),
              child: Text(section.heading, style: AppType.text.titleSmall),
            ),
            for (final String paragraph in section.body)
              Padding(
                padding: const EdgeInsets.only(bottom: AppSpace.xs),
                child: Text(paragraph,
                    style: AppType.text.bodySmall?.copyWith(color: colors.onSurfaceVariant)),
              ),
          ],
          const SizedBox(height: AppSpace.lg),
          Text(
            'यह ऐप में दिया गया हिंदी संस्करण है। अधिकारिक पाठ वेबसाइट पर प्रकाशित '
            'अंग्रेज़ी नीति है।',
            style: AppType.text.labelSmall?.copyWith(color: colors.onSurfaceVariant),
          ),
        ],
      ),
    );
  }
}

class _PolicySection {
  const _PolicySection(this.heading, this.body);

  final String heading;
  final List<String> body;
}
