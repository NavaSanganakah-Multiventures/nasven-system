import { COMPANY, type LegalDoc } from './types';

/**
 * The offline Android app is a different processing story from this website:
 * no account, no server, no network permission in a release build. It therefore
 * has its own policy, and this is the page to give the Play Store listing.
 */

/** Play Console contact for the app. */
export const APP = {
  name: 'NASVEN Jyotish (Offline)',
  packageId: 'com.nasven.nasven_astrology_offline',
  email: 'info@nasven.com',
  playUrl: 'https://play.google.com/store/apps/details?id=com.nasven.nasven_astrology_offline',
} as const;

export const appPrivacy: LegalDoc = {
  slug: 'app-privacy',
  updated: '2026-11-29',
  title: {
    en: 'App Privacy Policy — NASVEN Jyotish (Offline)',
    hi: 'ऐप गोपनीयता नीति — NASVEN ज्योतिष (ऑफ़लाइन)',
  },
  summary: {
    en: 'The Android app keeps everything on your own phone. We do not receive, see or process any of it.',
    hi: 'Android ऐप सब कुछ आपके फ़ोन में ही रखता है। वह डेटा हमें मिलता नहीं, दिखता नहीं और हम उसे प्रोसेस नहीं करते।',
  },
  sections: [
    {
      heading: { en: '1. Which app this covers', hi: '1. यह नीति किस ऐप पर लागू है' },
      body: [
        {
          en: `${APP.name} for Android, package ${APP.packageId}, published by ${COMPANY.legalName} (CIN ${COMPANY.cin}).`,
          hi: `Android के लिए ${APP.name}, पैकेज ${APP.packageId}, प्रकाशक ${COMPANY.legalName} (CIN ${COMPANY.cin})।`,
        },
        {
          en: 'It is written separately from the website policy because the app works without a network and we run no server for it. Where this document is silent, the general Privacy Policy applies.',
          hi: 'यह वेबसाइट की नीति से अलग इसलिए लिखी गई है कि ऐप बिना नेटवर्क चलता है और इसके लिए हमारा कोई सर्वर नहीं है। जहाँ यह दस्तावेज़ मौन है, वहाँ सामान्य गोपनीयता नीति लागू होगी।',
        },
      ],
    },
    {
      heading: { en: '2. What we do not do', hi: '2. हम क्या नहीं करते' },
      body: [
        {
          en: 'The app has no sign-up, no login, no subscription check and no cloud sync. It contains no advertising, analytics, crash-reporting or attribution SDK.',
          hi: 'ऐप में कोई साइन-अप, लॉगिन, सदस्यता जाँच या क्लाउड सिंक नहीं है। कोई विज्ञापन, एनालिटिक्स, क्रैश रिपोर्टिंग या एट्रिब्यूशन SDK नहीं है।',
        },
        {
          en: 'A release build of the app does not request the Android INTERNET permission, so it cannot send data anywhere. Only internal test builds carry that permission, for the developer debugging channel.',
          hi: 'ऐप का रिलीज़ बिल्ड Android की INTERNET अनुमति नहीं माँगता, इसलिए वह डेटा कहीं भेज ही नहीं सकता। केवल आंतरिक परीक्षण बिल्ड में यह अनुमति होती है, डेवलपर डिबगिंग चैनल के लिए।',
        },
        {
          en: 'We therefore collect no personal data through the app and share none. The Play Store Data safety declaration reads: no data collected, no data shared.',
          hi: 'इसलिए ऐप के ज़रिए हम कोई व्यक्तिगत डेटा एकत्र नहीं करते और कुछ साझा नहीं करते। Play Store की Data safety घोषणा है: कोई डेटा एकत्र नहीं, कोई साझा नहीं।',
        },
      ],
    },
    {
      heading: { en: '3. What the app stores on your device', hi: '3. ऐप आपके डिवाइस में क्या रखता है' },
      body: [
        {
          en: 'Everything you enter stays in the app\'s private storage: your profile (name, firm, phone, email, address), client records (name, father\'s name, date, time and place of birth, latitude, longitude, time zone), the charts computed from them, consultation notes, reminders and saved reports.',
          hi: 'आप जो कुछ दर्ज करते हैं वह ऐप की निजी स्टोरेज में रहता है: आपकी प्रोफ़ाइल (नाम, संस्थान, दूरभाष, ईमेल, पता), जातक रिकॉर्ड (नाम, पिता का नाम, जन्म तिथि, समय व स्थान, अक्षांश, रेखांश, टाइम ज़ोन), उनसे बनी कुण्डलियाँ, परामर्श टिप्पणियाँ, स्मरण और सहेजी रिपोर्ट।',
        },
        {
          en: 'This data is used only to compute and display the kundali, panchang, dasha, gochar and the other readings inside the app. Nothing is uploaded. We are not the data fiduciary for it: it is your professional record, on your own device.',
          hi: 'यह डेटा केवल ऐप के भीतर कुण्डली, पंचांग, दशा, गोचर और अन्य गणनाएँ दिखाने के लिए उपयोग होता है। कुछ भी अपलोड नहीं होता। हम इसके डेटा नियंत्रक नहीं हैं: यह आपका पेशेवर रिकॉर्ड है, आपके अपने डिवाइस पर।',
        },
      ],
    },
    {
      heading: { en: '4. Client data you enter', hi: '4. आपके द्वारा दर्ज जातक डेटा' },
      body: [
        {
          en: 'Birth details belong to your clients. As the person deciding why that data is processed, you are the data fiduciary for it under the DPDP Act, 2023, and you need a lawful basis — normally the client\'s consent — before recording it.',
          hi: 'जन्म विवरण आपके जातकों का है। उसे क्यों और कैसे रखा जा रहा है यह तय करने वाले आप हैं, यानी DPDP अधिनियम, 2023 के तहत आप उसके डेटा नियंत्रक हैं, और दर्ज करने से पहले आपको वैध आधार — सामान्यतः जातक की सहमति — लेना है।',
        },
        {
          en: 'Tell your clients that their details are stored on your device, why, and how they can ask you to correct or delete them. A short consent line at the start of a consultation is usually enough.',
          hi: 'जातक को बताएँ कि उसका विवरण आपके डिवाइस में रखा जा रहा है, क्यों, और सुधार या मिटाने के लिए वह कैसे कह सकता है। परामर्श की शुरुआत में एक छोटी सहमति पंक्ति सामान्यतः पर्याप्त है।',
        },
        {
          en: 'We cannot access, recover or delete this data for you, because we never receive it.',
          hi: 'हम यह डेटा देख, वापस या मिटा नहीं सकते, क्योंकि वह हमें मिलता ही नहीं।',
        },
      ],
    },
    {
      heading: { en: '5. Backups', hi: '5. बैकअप' },
      body: [
        {
          en: 'The app can export an encrypted backup file. The passphrase is chosen by you and is never stored or transmitted; if it is lost, nobody — including us — can open the backup.',
          hi: 'ऐप एन्क्रिप्टेड बैकअप फ़ाइल निर्यात कर सकता है। पासफ़्रेज़ आप चुनते हैं और वह कहीं सहेजा या भेजा नहीं जाता; खो जाने पर कोई — हम भी नहीं — उसे खोल नहीं सकता।',
        },
        {
          en: 'Where that file goes is your choice. If you place a backup in a third-party cloud, that provider\'s terms apply to it.',
          hi: 'वह फ़ाइल कहाँ रखें, यह आपका निर्णय है। किसी तीसरे पक्ष के क्लाउड में रखने पर उस प्रदाता की शर्तें लागू होंगी।',
        },
      ],
    },
    {
      heading: { en: '6. Permissions and why', hi: '6. अनुमतियाँ और उनका कारण' },
      body: [
        {
          en: 'Notifications: to show the reminders you set for a client\'s birthday, anniversary or follow-up. Local only — no push service is involved.',
          hi: 'सूचनाएँ: जातक के जन्मदिन, वर्षगाँठ या फ़ॉलो-अप के आपके सेट किए स्मरण दिखाने के लिए। पूरी तरह स्थानीय — कोई पुश सेवा नहीं।',
        },
        {
          en: 'Run after restart: so those reminders survive a phone restart.',
          hi: 'रीस्टार्ट के बाद चलना: फ़ोन बंद-चालू होने पर स्मरण बने रहें, इसके लिए।',
        },
        {
          en: 'Location: not requested. Place names, latitude, longitude and time zone come from a city list bundled inside the app, so a birth place can be entered with location switched off.',
          hi: 'लोकेशन: नहीं माँगी जाती। स्थान, अक्षांश, रेखांश और टाइम ज़ोन ऐप में बंडल शहर-सूची से आते हैं, इसलिए लोकेशन बंद रखकर भी जन्म स्थान दर्ज हो सकता है।',
        },
      ],
    },
    {
      heading: { en: '7. Retention and deletion', hi: '7. कब तक रखा जाता है और मिटाना' },
      body: [
        {
          en: 'Data stays on the phone until you delete a record inside the app or uninstall the app. Uninstalling removes the app database and preferences from the device.',
          hi: 'डेटा तब तक फ़ोन में रहता है जब तक आप ऐप में रिकॉर्ड न मिटाएँ या ऐप अनइंस्टॉल न करें। अनइंस्टॉल करने पर ऐप का डेटाबेस और सेटिंग्स हट जाती हैं।',
        },
        {
          en: 'Backup files you exported are not removed by uninstalling; delete those wherever you saved them.',
          hi: 'आपके निर्यात किए बैकअप फ़ाइलें अनइंस्टॉल से नहीं हटतीं; उन्हें जहाँ रखा है वहाँ से मिटाएँ।',
        },
      ],
    },
    {
      heading: { en: '8. Security', hi: '8. सुरक्षा' },
      body: [
        {
          en: 'The app database sits in Android\'s private app storage, which other apps cannot read. Backups are encrypted with your passphrase.',
          hi: 'ऐप का डेटाबेस Android की निजी ऐप स्टोरेज में रहता है, जिसे दूसरे ऐप पढ़ नहीं सकते। बैकअप आपके पासफ़्रेज़ से एन्क्रिप्ट रहते हैं।',
        },
        {
          en: 'Set a screen lock on the phone: an unlocked device lets anyone holding it read your client records. We cannot protect data on a device we do not control.',
          hi: 'फ़ोन पर स्क्रीन लॉक रखें: खुला डिवाइस जिसके हाथ लगे, वह आपके जातक रिकॉर्ड पढ़ सकता है। जिस डिवाइस पर हमारा नियंत्रण नहीं, उसकी सुरक्षा हम नहीं दे सकते।',
        },
      ],
    },
    {
      heading: { en: '9. Children', hi: '9. बच्चे' },
      body: [
        {
          en: 'The app is a professional tool for practising astrologers and is not directed at children. A child\'s chart may be recorded by an astrologer at a parent\'s request; that record is the astrologer\'s and the parent\'s consent applies to it.',
          hi: 'यह ऐप ज्योतिषियों के पेशेवर उपयोग का साधन है, बच्चों के लिए नहीं। माता-पिता के कहने पर ज्योतिषी बच्चे की कुण्डली दर्ज कर सकते हैं; वह रिकॉर्ड ज्योतिषी का है और उस पर माता-पिता की सहमति लागू होती है।',
        },
      ],
    },
    {
      heading: { en: '10. Your rights and grievances', hi: '10. आपके अधिकार और शिकायत' },
      body: [
        {
          en: 'Because we hold no app data, a request to see, correct or erase what is in the app is made to the astrologer who entered it.',
          hi: 'चूँकि ऐप का डेटा हमारे पास नहीं है, ऐप में मौजूद जानकारी देखने, सुधारने या मिटाने का अनुरोध उस ज्योतिषी से करें जिसने वह दर्ज की है।',
        },
        {
          en: `For anything about this policy, write to ${APP.email}, or to ${COMPANY.legalName}, ${COMPANY.address}. You may also complain to the Data Protection Board of India.`,
          hi: `इस नीति से जुड़े किसी प्रश्न के लिए ${APP.email} पर लिखें, या ${COMPANY.legalName}, ${COMPANY.addressHi} को। आप Data Protection Board of India में भी शिकायत कर सकते हैं।`,
        },
      ],
    },
    {
      heading: { en: '11. Changes to this policy', hi: '11. नीति में बदलाव' },
      body: [
        {
          en: 'Every version carries the date of its last substantive revision. If a future release adds a feature that needs a network — an optional cloud backup, for example — this policy and the Play Store listing will be updated before that release ships.',
          hi: 'हर संस्करण पर अंतिम महत्वपूर्ण संशोधन की तिथि अंकित रहती है। भविष्य में यदि कोई सुविधा नेटवर्क माँगे — जैसे वैकल्पिक क्लाउड बैकअप — तो उस रिलीज़ से पहले यह नीति और Play Store विवरण अद्यतन किए जाएँगे।',
        },
      ],
    },
  ],
};
