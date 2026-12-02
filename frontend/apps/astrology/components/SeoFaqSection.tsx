import React from 'react';

const FAQS = [
  {
    q: 'NASVEN Jyotish पर कुंडली और पंचांग गणना किस पद्धति से होती है?',
    a: 'यहाँ दृक्-गणित एवं सूर्य-सिद्धांत पर आधारित शुद्ध वैदिक खगोलीय गणना (लाहिरि/चित्रापक्ष अयनांश सहित) का उपयोग किया जाता है।',
  },
  {
    q: 'क्या यहाँ जन्म कुंडली, अष्टकवर्ग और विम्शोत्तरी दशा निःशुल्क देख सकते हैं?',
    a: 'हाँ, त्वरित कुंडली, आज का पंचांग, चौघड़िया, और मुख्य वैदिक उपकरण सीधे ऑनलाइन उपलब्ध हैं।',
  },
  {
    q: 'क्या आचार्य से व्यक्तिगत ज्योतिष परामर्श (Consultation) बुक किया जा सकता है?',
    a: 'हाँ, आप /consult पेज से अपनी सुविधानुसार स्लॉट चुनकर ऑनलाइन या व्यक्तिगत परामर्श बुक कर सकते हैं।',
  },
];

const faqJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: FAQS.map((item) => ({
    '@type': 'Question',
    name: item.q,
    acceptedAnswer: {
      '@type': 'Answer',
      text: item.a,
    },
  })),
};

export default function SeoFaqSection() {
  return (
    <section id="faq" className="space-y-6 pt-4">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />
      <div className="text-center space-y-2">
        <h2 className="text-2xl sm:text-3xl font-bold text-white">अक्सर पूछे जाने वाले प्रश्न (FAQ)</h2>
        <p className="text-xs sm:text-sm text-slate-400">
          वैदिक ज्योतिष गणना, कुंडली मिलान और परामर्श से जुड़े प्रमुख प्रश्नों के उत्तर।
        </p>
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        {FAQS.map((item) => (
          <article
            key={item.q}
            className="rounded-xl border border-slate-800 bg-slate-900/60 p-5 space-y-2"
          >
            <h3 className="text-sm font-semibold text-amber-300">{item.q}</h3>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">{item.a}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
