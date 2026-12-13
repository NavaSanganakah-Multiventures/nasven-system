import { COMPANY, type LegalDoc } from './types';

export const contact: LegalDoc = {
  slug: 'contact',
  updated: '2026-11-29',
  title: { en: 'Contact Us', hi: 'संपर्क करें' },
  summary: {
    en: 'Registered particulars, how to reach us, and how long we take to reply.',
    hi: 'पंजीकृत विवरण, हम तक पहुँचने का तरीका, और उत्तर देने में लगने वाला समय।',
  },
  sections: [
    {
      heading: { en: '1. Registered office', hi: '1. पंजीकृत कार्यालय' },
      body: [
        {
          en: `${COMPANY.legalName}. CIN ${COMPANY.cin}. NIC ${COMPANY.nic}. DPIIT recognition ${COMPANY.dpiit}.`,
          hi: `${COMPANY.legalName}। CIN ${COMPANY.cin}। NIC ${COMPANY.nic}। DPIIT मान्यता ${COMPANY.dpiit}।`,
        },
        {
          en: `Address: ${COMPANY.address}.`,
          hi: `पता: ${COMPANY.addressHi}।`,
        },
      ],
    },
    {
      heading: { en: '2. How to reach us', hi: '2. हम तक कैसे पहुँचें' },
      body: [
        {
          en: `Email: ${COMPANY.email} — for orders, delivery, refunds, privacy requests and general questions. Phone: ${COMPANY.phone}. Working hours: ${COMPANY.hours}.`,
          hi: `ईमेल: ${COMPANY.email} — ऑर्डर, डिलीवरी, रिफंड, गोपनीयता अनुरोध और सामान्य प्रश्नों के लिए। फ़ोन: ${COMPANY.phone}। कार्य समय: सोमवार से रविवार, 09:00–16:00 (भारतीय मानक समय)।`,
        },
        {
          en: 'We answer email within one working day. If you write on a Sunday or a public holiday, expect the reply on the next working day.',
          hi: 'हम ईमेल का उत्तर एक कार्यदिवस में देते हैं। रविवार या सार्वजनिक अवकाश पर लिखने पर उत्तर अगले कार्यदिवस पर मिलेगा।',
        },
      ],
    },
    {
      heading: { en: '3. Grievance Officer', hi: '3. शिकायत अधिकारी' },
      body: [
        {
          en: `Grievance Officer: Acharya Pandit Dheerendra Tripathi (Director), ${COMPANY.legalName}. Write with the order reference and a description of the problem. We acknowledge within 48 hours and aim to resolve within 15 days.`,
          hi: `शिकायत अधिकारी: आचार्य पंडित धीरेंद्र त्रिपाठी (निदेशक), ${COMPANY.legalName}। ऑर्डर संदर्भ और समस्या के विवरण के साथ लिखें। हम 48 घंटे में पावती देते हैं और 15 दिनों में समाधान का प्रयास करते हैं।`,
        },
      ],
    },
    {
      heading: { en: '4. What we can help with', hi: '4. हम किसमें सहायता कर सकते हैं' },
      body: [
        {
          en: 'Account access, product delivery, invoices and GST details, refund requests, privacy requests and technical faults in a report or module.',
          hi: 'खाता एक्सेस, उत्पाद डिलीवरी, चालान और GST विवरण, रिफंड अनुरोध, गोपनीयता अनुरोध तथा रिपोर्ट या मॉड्यूल में तकनीकी खराबी।',
        },
        {
          en: 'We cannot provide medical, legal, financial or psychological advice, and we cannot interpret a report as a decision about your life. For anything of that kind, please consult a qualified professional.',
          hi: 'हम चिकित्सकीय, कानूनी, वित्तीय या मनोवैज्ञानिक सलाह नहीं दे सकते, और किसी रिपोर्ट को आपके जीवन के निर्णय के रूप में व्याख्यायित नहीं कर सकते। ऐसी किसी भी बात के लिए योग्य पेशेवर से परामर्श करें।',
        },
      ],
    },
  ],
};
