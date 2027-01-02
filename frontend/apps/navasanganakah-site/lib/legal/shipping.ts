import { COMPANY, type LegalDoc } from './types';

export const shipping: LegalDoc = {
  slug: 'shipping',
  updated: '2027-01-02',
  title: { en: 'Digital Delivery Policy', hi: 'डिजिटल डिलीवरी नीति' },
  summary: {
    en: 'How and when a digital purchase reaches you. Everything on this website is delivered electronically; there is no physical shipping.',
    hi: 'आपकी डिजिटल खरीद आप तक कैसे और कब पहुँचती है। इस वेबसाइट की हर वस्तु इलेक्ट्रॉनिक रूप से दी जाती है; कोई भौतिक शिपिंग नहीं है।',
  },
  sections: [
    {
      heading: { en: '1. Digital delivery', hi: '1. डिजिटल डिलीवरी' },
      body: [
        {
          en: 'Every product sold here — software access, computational reports, structured databases and online skill modules — is delivered through this web portal or by email. Nothing is shipped by post or courier.',
          hi: 'यहाँ बेची जाने वाली हर वस्तु — सॉफ्टवेयर एक्सेस, कम्प्यूटेशनल रिपोर्ट, संरचित डेटाबेस और ऑनलाइन कौशल मॉड्यूल — इसी वेब पोर्टल या ईमेल से दी जाती है। डाक या कूरियर से कुछ नहीं भेजा जाता।',
        },
      ],
    },
    {
      heading: { en: '2. How long it takes', hi: '2. कितना समय लगता है' },
      body: [
        {
          en: 'Access and download links are released as soon as the payment is confirmed by the gateway — normally within a few minutes. If nothing appears in your account or inbox, the outer limit is 24 hours from confirmation.',
          hi: 'भुगतान की गेटवे द्वारा पुष्टि होते ही एक्सेस और डाउनलोड लिंक जारी हो जाते हैं — सामान्यतः कुछ मिनटों में। यदि खाते या इनबॉक्स में कुछ न दिखे, तो पुष्टि से 24 घंटे की बाहरी सीमा है।',
        },
        {
          en: 'Course modules are opened in sequence as each module is completed, and a module is never withheld after payment.',
          hi: 'पाठ्यक्रम मॉड्यूल क्रम से खुलते हैं, प्रत्येक मॉड्यूल पूरा होने पर; भुगतान के बाद कोई मॉड्यूल रोका नहीं जाता।',
        },
      ],
    },
    {
      heading: { en: '3. If delivery fails', hi: '3. यदि डिलीवरी न हो' },
      body: [
        {
          en: 'Check the spam folder, then write to us with the order reference. We re-issue the link or restore access at no charge. If a wrong email address was entered at checkout, we correct it once identity is confirmed through the registered phone or email.',
          hi: 'स्पैम फ़ोल्डर देखें, फिर ऑर्डर संदर्भ के साथ हमें लिखें। हम बिना शुल्क लिंक दोबारा जारी करते हैं या एक्सेस बहाल करते हैं। यदि चेकआउट पर गलत ईमेल भरा गया था, तो पंजीकृत फ़ोन या ईमेल से पुष्टि के बाद हम उसे एक बार सुधारते हैं।',
        },
      ],
    },
    {
      heading: { en: '4. Digital delivery only', hi: '4. केवल डिजिटल डिलीवरी' },
      body: [
        {
          en: 'Every product and service is delivered electronically on this platform. We do not supply goods on physical media, so there is no courier dispatch or shipping charge. If that ever changes, this policy will be updated before any physical media is offered.',
          hi: 'इस मंच पर प्रत्येक उत्पाद और सेवा इलेक्ट्रॉनिक रूप से दी जाती है। हम भौतिक मीडिया पर सामान आपूर्ति नहीं करते, इसलिए कोई कूरियर प्रेषण या शिपिंग शुल्क नहीं है। यदि भविष्य में ऐसा कभी हो, तो किसी भी भौतिक मीडिया की पेशकश से पहले यह नीति अद्यतन की जाएगी।',
        },
      ],
    },
    {
      heading: { en: '5. Delivery address and charges', hi: '5. पता और शुल्क' },
      body: [
        {
          en: 'Our registered office, where all correspondence is received, is: ' + COMPANY.address + '. No shipping charge is levied on digital delivery. Any charge for physical media, if it is ever offered, is shown at checkout before payment.',
          hi: 'हमारा पंजीकृत कार्यालय, जहाँ सारा पत्राचार प्राप्त होता है: ' + COMPANY.addressHi + '। डिजिटल डिलीवरी पर कोई शिपिंग शुल्क नहीं लिया जाता। भौतिक मीडिया का शुल्क, यदि कभी दिया जाए, भुगतान से पहले चेकआउट पर दिखाया जाएगा।',
        },
      ],
    },
    {
      heading: { en: '6. Contact', hi: '6. संपर्क' },
      body: [
        {
          en: `Delivery problems: ${COMPANY.email}, ${COMPANY.phone}. Hours: ${COMPANY.hours}.`,
          hi: `डिलीवरी संबंधी समस्या: ${COMPANY.email}, ${COMPANY.phone}। समय: सोमवार से रविवार, 09:00–16:00 (भारतीय मानक समय)।`,
        },
      ],
    },
  ],
};
