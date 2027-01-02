import { COMPANY, type LegalDoc } from './types';

export const privacy: LegalDoc = {
  slug: 'privacy',
  updated: '2026-11-29',
  title: { en: 'Privacy Policy', hi: 'गोपनीयता नीति' },
  summary: {
    en: 'This policy explains what personal data we collect when you use this website, why we collect it, how long we keep it and the rights you have over it.',
    hi: 'यह नीति बताती है कि इस वेबसाइट के उपयोग पर हम कौन-सा व्यक्तिगत डेटा लेते हैं, क्यों लेते हैं, कितने समय रखते हैं और उस पर आपके क्या अधिकार हैं।',
  },
  sections: [
    {
      heading: { en: '1. Who controls your data', hi: '1. आपके डेटा का नियंत्रक' },
      body: [
        {
          en: `${COMPANY.legalName}, CIN ${COMPANY.cin}, registered office ${COMPANY.address}, is the data fiduciary for the personal data described in this policy. We process personal data in accordance with the Digital Personal Data Protection Act, 2023.`,
          hi: `${COMPANY.legalName}, CIN ${COMPANY.cin}, पंजीकृत कार्यालय ${COMPANY.addressHi}, इस नीति में वर्णित व्यक्तिगत डेटा का नियंत्रक है। हम व्यक्तिगत डेटा का प्रसंस्करण डिजिटल व्यक्तिगत डेटा संरक्षण अधिनियम, 2023 के अनुसार करते हैं।`,
        },
      ],
    },
    {
      heading: { en: '2. What we collect', hi: '2. हम क्या एकत्र करते हैं' },
      body: [
        {
          en: 'Account data: your name, email address and phone number, and the password you set (stored only as a one-way hash). Order data: the products you buy, the amount paid and your GST details where you ask for a business invoice.',
          hi: 'खाता डेटा: आपका नाम, ईमेल पता, फ़ोन नंबर और आपका बनाया पासवर्ड (केवल एकतरफ़ा हैश के रूप में संग्रहित)। ऑर्डर डेटा: आपके खरीदे उत्पाद, भुगतान राशि, और व्यावसायिक चालान माँगने पर आपके GST विवरण।',
        },
        {
          en: 'Payment data is entered on the payment gateway\'s own secure page. We receive only a confirmation, the last four digits of the instrument where the gateway shares them, and a transaction reference — never your full card number, CVV, UPI PIN or bank password.',
          hi: 'भुगतान विवरण पेमेंट गेटवे के अपने सुरक्षित पृष्ठ पर भरा जाता है। हमें केवल पुष्टि, गेटवे द्वारा साझा किए जाने पर साधन के अंतिम चार अंक और लेनदेन संदर्भ मिलता है — आपका पूरा कार्ड नंबर, CVV, UPI पिन या बैंक पासवर्ड कभी नहीं।',
        },
        {
          en: 'Usage data: pages visited, the browser and device you use, approximate location from your IP address, and error logs. Support data: the messages you send us and our replies.',
          hi: 'उपयोग डेटा: देखे गए पृष्ठ, आपका ब्राउज़र व डिवाइस, IP पते से अनुमानित स्थान और त्रुटि लॉग। सहायता डेटा: आपके संदेश और हमारे उत्तर।',
        },
        {
          en: 'Public inquiry form: your name, email address, optional organization name, message, and minimal hashed request metadata (such as IP/user-agent) used strictly to prevent abuse and reply to your inquiry. You may request deletion anytime by emailing info@navasanganakah.com.',
          hi: 'पब्लिक संपर्क फ़ॉर्म: आपका नाम, ईमेल पता, वैकल्पिक संस्था/कंपनी नाम, संदेश और दुरुपयोग रोकने के लिए सीमित हैश्ड अनुरोध मेटाडेटा (जैसे IP/user-agent)। आप info@navasanganakah.com पर ईमेल करके कभी भी अपने डेटा को हटाने का अनुरोध कर सकते हैं।',
        },
      ],
    },
    {
      heading: { en: '3. Why we use it', hi: '3. हम इसका उपयोग क्यों करते हैं' },
      body: [
        {
          en: 'To create and secure your account, deliver the product you bought, raise GST invoices, answer support requests, prevent fraud and duplicate payments, meet statutory record-keeping duties, and understand which pages and modules need improvement.',
          hi: 'आपका खाता बनाने और सुरक्षित रखने, खरीदा गया उत्पाद पहुँचाने, GST चालान जारी करने, सहायता अनुरोधों का उत्तर देने, धोखाधड़ी और दोहरे भुगतान रोकने, वैधानिक अभिलेख दायित्व निभाने तथा यह समझने के लिए कि किन पृष्ठों और मॉड्यूलों में सुधार चाहिए।',
        },
        {
          en: 'We do not sell your personal data, and we do not use it for third-party advertising.',
          hi: 'हम आपका व्यक्तिगत डेटा नहीं बेचते और उसे तीसरे पक्ष के विज्ञापन के लिए उपयोग नहीं करते।',
        },
      ],
    },
    {
      heading: { en: '4. Consent and lawful basis', hi: '4. सहमति और वैध आधार' },
      body: [
        {
          en: 'We process personal data with your consent, given when you create an account or place an order, and where the law requires it for performing our contract with you, for our legitimate business purposes, or to comply with a legal obligation.',
          hi: 'हम व्यक्तिगत डेटा आपकी सहमति से संसाधित करते हैं, जो खाता बनाते या ऑर्डर देते समय दी जाती है; तथा जहाँ कानून कहता है वहाँ आपसे अनुबंध निभाने, अपने वैध व्यावसायिक उद्देश्यों या किसी कानूनी दायित्व के पालन के लिए।',
        },
      ],
    },
    {
      heading: { en: '5. Who we share it with', hi: '5. हम किसके साथ साझा करते हैं' },
      body: [
        {
          en: 'Only with service providers who help us run the business — the payment gateway, our email and SMS delivery provider, and our hosting infrastructure — and with statutory authorities where the law requires it. Each provider receives only what its job needs.',
          hi: 'केवल उन सेवा प्रदाताओं के साथ जो व्यवसाय चलाने में सहायता करते हैं — पेमेंट गेटवे, ईमेल व SMS प्रदाता और होस्टिंग अवसंरचना — तथा जहाँ कानून कहता है वहाँ वैधानिक प्राधिकारियों के साथ। प्रत्येक प्रदाता को केवल उतना ही मिलता है जितना उसके काम के लिए आवश्यक है।',
        },
      ],
    },
    {
      heading: { en: '6. Cookies', hi: '6. कुकीज़' },
      body: [
        {
          en: 'This website sets one functional cookie (preferred-lang, one year) to remember your language choice, and stores the same preference in your browser\'s local storage. We do not set advertising cookies. You can block cookies in your browser; only the language preference will stop being remembered.',
          hi: 'यह वेबसाइट आपकी भाषा पसंद याद रखने के लिए एक कार्यात्मक कुकी (preferred-lang, एक वर्ष) रखती है और वही पसंद आपके ब्राउज़र के लोकल स्टोरेज में सहेजती है। हम विज्ञापन कुकीज़ नहीं रखते। आप ब्राउज़र में कुकीज़ बंद कर सकते हैं; तब केवल भाषा पसंद याद नहीं रहेगी।',
        },
      ],
    },
    {
      heading: { en: '7. How long we keep it', hi: '7. हम इसे कितने समय रखते हैं' },
      body: [
        {
          en: 'Account and order records are kept while your account is active and for the period afterwards that tax and company law require (currently eight years for financial records). Support messages are kept for two years. After that the data is deleted or irreversibly anonymised.',
          hi: 'खाता और ऑर्डर अभिलेख आपके खाते के सक्रिय रहने तक तथा उसके बाद उतने समय तक रखे जाते हैं जितना कर और कंपनी कानून कहता है (वित्तीय अभिलेख वर्तमान में आठ वर्ष)। सहायता संदेश दो वर्ष रखे जाते हैं। उसके बाद डेटा हटा दिया जाता है या अपरिवर्तनीय रूप से अनाम कर दिया जाता है।',
        },
      ],
    },
    {
      heading: { en: '8. Security', hi: '8. सुरक्षा' },
      body: [
        {
          en: 'Traffic to this site is encrypted in transit, access to personal data is limited to those who need it, and card details never reach our servers. No system is perfectly secure, so if a breach ever affects your data we will inform you and the authority as required by law.',
          hi: 'इस साइट का ट्रैफ़िक पारगमन में एन्क्रिप्टेड है, व्यक्तिगत डेटा तक पहुँच केवल आवश्यकता वालों तक सीमित है, और कार्ड विवरण हमारे सर्वर तक नहीं पहुँचते। कोई भी प्रणाली पूर्णतः सुरक्षित नहीं होती, इसलिए यदि कभी कोई सेंध आपके डेटा को प्रभावित करे, तो कानून के अनुसार हम आपको और प्राधिकारी को सूचित करेंगे।',
        },
      ],
    },
    {
      heading: { en: '9. Your rights', hi: '9. आपके अधिकार' },
      body: [
        {
          en: 'You may ask for a copy of the personal data we hold about you, ask us to correct anything inaccurate, ask for erasure where we no longer need it, withdraw consent for optional processing, and nominate someone to exercise these rights on your behalf.',
          hi: 'आप अपने बारे में रखे व्यक्तिगत डेटा की प्रति माँग सकते हैं, किसी गलत जानकारी को सुधरवा सकते हैं, जहाँ आवश्यकता न रहे वहाँ मिटाने का अनुरोध कर सकते हैं, वैकल्पिक प्रसंस्करण की सहमति वापस ले सकते हैं, और अपनी ओर से ये अधिकार प्रयोग करने के लिए किसी को नामित कर सकते हैं।',
        },
        {
          en: `Write to ${COMPANY.email} with the subject "Privacy request". We reply within 15 days. Statutory records we must keep cannot be erased before their retention period ends.`,
          hi: `${COMPANY.email} पर "Privacy request" विषय के साथ लिखें। हम 15 दिनों में उत्तर देते हैं। जो वैधानिक अभिलेख रखना अनिवार्य है, उन्हें अवधि पूरी होने से पहले नहीं मिटाया जा सकता।`,
        },
      ],
    },
    {
      heading: { en: '10. Children', hi: '10. बच्चे' },
      body: [
        {
          en: 'Our products are meant for adults. We do not knowingly collect personal data of anyone under 18 without the consent of a parent or guardian. If such data reaches us, tell us and we will delete it.',
          hi: 'हमारे उत्पाद वयस्कों के लिए हैं। माता-पिता या अभिभावक की सहमति के बिना 18 वर्ष से कम आयु के किसी व्यक्ति का व्यक्तिगत डेटा हम जानबूझकर नहीं लेते। यदि ऐसा डेटा हमारे पास पहुँचे, तो बताइए — हम उसे हटा देंगे।',
        },
      ],
    },
    {
      heading: { en: '11. Changes and contact', hi: '11. परिवर्तन और संपर्क' },
      body: [
        {
          en: 'When this policy changes, the revised version appears on this page with a new date. Questions and complaints go to the Grievance Officer, Acharya Pandit Dheerendra Tripathi (Director), at the address, email and phone number below; we acknowledge within 48 hours and aim to resolve within 15 days.',
          hi: 'जब यह नीति बदले, संशोधित संस्करण नई तिथि के साथ इसी पृष्ठ पर आएगा। प्रश्न और शिकायतें शिकायत अधिकारी, आचार्य पंडित धीरेंद्र त्रिपाठी (निदेशक), को नीचे दिए पते, ईमेल और फ़ोन पर भेजें; हम 48 घंटे में पावती देते हैं और 15 दिनों में समाधान का प्रयास करते हैं।',
        },
        {
          en: `Postal: ${COMPANY.address}. Email: ${COMPANY.email}. Phone: ${COMPANY.phone}.`,
          hi: `डाक: ${COMPANY.addressHi}। ईमेल: ${COMPANY.email}। फ़ोन: ${COMPANY.phone}।`,
        },
      ],
    },
  ],
};
