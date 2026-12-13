import { COMPANY, type LegalDoc } from './types';

export const refund: LegalDoc = {
  slug: 'refund',
  updated: '2026-11-29',
  title: { en: 'Refund and Cancellation Policy', hi: 'रिफंड एवं रद्दीकरण नीति' },
  summary: {
    en: 'When a payment can be refunded, when it cannot, and how long each step takes.',
    hi: 'भुगतान कब वापस हो सकता है, कब नहीं, और हर चरण में कितना समय लगता है।',
  },
  sections: [
    {
      heading: { en: '1. What this policy covers', hi: '1. यह नीति किस पर लागू है' },
      body: [
        {
          en: 'Every product sold on this website is a digital deliverable — software access, a computational report, a structured database or an online skill module. Because digital goods can be copied the moment they are delivered, the rules below are tied to whether the product has been accessed or not.',
          hi: 'इस वेबसाइट पर बेचा जाने वाला प्रत्येक उत्पाद डिजिटल है — सॉफ्टवेयर एक्सेस, कम्प्यूटेशनल रिपोर्ट, संरचित डेटाबेस या ऑनलाइन कौशल मॉड्यूल। डिजिटल वस्तु डिलीवरी के क्षण से कॉपी हो सकती है, इसलिए नीचे के नियम इस पर निर्भर हैं कि उत्पाद का उपयोग हुआ या नहीं।',
        },
      ],
    },
    {
      heading: { en: '2. Full refund within 48 hours', hi: '2. 48 घंटे में पूरा रिफंड' },
      body: [
        {
          en: 'If you have paid but have not opened, downloaded or used the product, write to us within 48 hours of payment and we will refund the full amount. No reason is needed.',
          hi: 'यदि भुगतान कर दिया है पर उत्पाद खोला, डाउनलोड या उपयोग नहीं किया है, तो भुगतान के 48 घंटे के भीतर हमें लिखें — हम पूरी राशि लौटा देंगे। कारण बताना आवश्यक नहीं।',
        },
      ],
    },
    {
      heading: { en: '3. Defective deliverable within 7 days', hi: '3. खराब डिलीवरेबल पर 7 दिन' },
      body: [
        {
          en: 'If a report does not open, a download link has expired, or a module fails to run correctly, tell us within 7 days of payment with the order reference and, where possible, a screenshot. We will first try to repair the deliverable or restore access. If we cannot fix it, you get a refund of the amount paid for that product.',
          hi: 'यदि रिपोर्ट नहीं खुलती, डाउनलोड लिंक की अवधि बीत गई, या मॉड्यूल ठीक से नहीं चलता, तो भुगतान के 7 दिन के भीतर ऑर्डर संदर्भ और हो सके तो स्क्रीनशॉट के साथ बताएँ। हम पहले डिलीवरेबल ठीक करने या एक्सेस बहाल करने का प्रयास करेंगे। ठीक न हो पाने पर उस उत्पाद की भुगतान राशि लौटा दी जाएगी।',
        },
      ],
    },
    {
      heading: { en: '4. When no refund is given', hi: '4. कब रिफंड नहीं मिलेगा' },
      body: [
        {
          en: 'No refund is due where the product has already been accessed or downloaded and works as described, where the request comes after the 48-hour or 7-day window, or where the complaint is about the conclusions a report reaches rather than a fault in the product.',
          hi: 'रिफंड नहीं मिलेगा जहाँ उत्पाद का उपयोग या डाउनलोड हो चुका है और वह विवरण के अनुसार काम कर रहा है, जहाँ अनुरोध 48 घंटे या 7 दिन की अवधि के बाद आया है, अथवा जहाँ शिकायत उत्पाद की खराबी के बजाय रिपोर्ट के निष्कर्षों के बारे में है।',
        },
        {
          en: 'All products are delivered electronically. We do not dispatch physical media; if that ever changes, this policy will be updated before any physical dispatch.',
          hi: 'सभी उत्पाद इलेक्ट्रॉनिक रूप से दिए जाते हैं। हम भौतिक मीडिया नहीं भेजते; यदि भविष्य में ऐसा कभी हो, तो किसी भी भौतिक प्रेषण से पहले यह नीति अद्यतन की जाएगी।',
        },
      ],
    },
    {
      heading: { en: '5. Cancellation before delivery', hi: '5. डिलीवरी से पहले रद्दीकरण' },
      body: [
        {
          en: 'You may cancel an order at any time before the product is released. Cancel from your account, or write to us; a cancelled order is refunded in full.',
          hi: 'उत्पाद जारी होने से पहले आप कभी भी ऑर्डर रद्द कर सकते हैं — अपने खाते से, या हमें लिखकर। रद्द किए गए ऑर्डर की पूरी राशि लौटाई जाती है।',
        },
      ],
    },
    {
      heading: { en: '6. Failed, duplicate or wrong payments', hi: '6. असफल, दोहरा या गलत भुगतान' },
      body: [
        {
          en: 'If money is debited but the order is not confirmed, or the same order is charged twice, we verify it with the gateway and refund the excess. Failed payments are normally reversed by your bank or the gateway within 5 to 7 working days without any action from you.',
          hi: 'यदि राशि कट गई पर ऑर्डर पुष्ट नहीं हुआ, या एक ही ऑर्डर का दोहरा भुगतान हुआ, तो हम गेटवे से पुष्टि कर अतिरिक्त राशि लौटाते हैं। असफल भुगतान सामान्यतः आपके बैंक या गेटवे द्वारा 5 से 7 कार्यदिवसों में बिना किसी कार्रवाई के वापस हो जाते हैं।',
        },
      ],
    },
    {
      heading: { en: '7. How a refund is processed', hi: '7. रिफंड कैसे होता है' },
      body: [
        {
          en: `Send the request to ${COMPANY.email} with the order reference. We decide within 3 working days and, where approved, initiate the refund to the original payment method. The money usually reaches you in 5 to 7 working days; the exact time depends on your bank or card issuer, and gateway charges already levied may be deducted where the gateway does not return them.`,
          hi: `${COMPANY.email} पर ऑर्डर संदर्भ के साथ अनुरोध भेजें। हम 3 कार्यदिवसों में निर्णय लेते हैं और स्वीकृति पर मूल भुगतान विधि में रिफंड शुरू करते हैं। राशि सामान्यतः 5 से 7 कार्यदिवसों में पहुँचती है; सटीक समय आपके बैंक या कार्ड जारीकर्ता पर निर्भर है, और गेटवे द्वारा लिए गए शुल्क काटे जा सकते हैं जहाँ गेटवे उन्हें वापस नहीं करता।`,
        },
      ],
    },
    {
      heading: { en: '8. Chargebacks', hi: '8. चार्जबैक' },
      body: [
        {
          en: 'Please write to us before raising a chargeback with your bank; most issues are settled in a day. Where a chargeback is raised for a product that was delivered and accessed, we will contest it with the delivery and access records.',
          hi: 'बैंक में चार्जबैक उठाने से पहले हमें लिखें; अधिकांश मामले एक दिन में सुलझ जाते हैं। जहाँ डिलीवर और उपयोग किए गए उत्पाद के लिए चार्जबैक उठाया जाए, हम डिलीवरी और एक्सेस अभिलेखों के साथ उसका प्रतिवाद करेंगे।',
        },
      ],
    },
    {
      heading: { en: '9. Contact', hi: '9. संपर्क' },
      body: [
        {
          en: `Grievance Officer: Acharya Pandit Dheerendra Tripathi (Director), ${COMPANY.legalName}. ${COMPANY.address}. Email: ${COMPANY.email}. Phone: ${COMPANY.phone}.`,
          hi: `शिकायत अधिकारी: आचार्य पंडित धीरेंद्र त्रिपाठी (निदेशक), ${COMPANY.legalName}। ${COMPANY.addressHi}। ईमेल: ${COMPANY.email}। फ़ोन: ${COMPANY.phone}।`,
        },
      ],
    },
  ],
};
