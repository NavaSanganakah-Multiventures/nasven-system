import React from 'react';

const FAQS = [
  {
    id: 'vedic-methodology',
    q: 'NASVEN Jyotish पर कुंडली और पंचांग गणना किस पद्धति से होती है?',
    a: 'यहाँ दृक्-गणित एवं सूर्य-सिद्धांत पर आधारित शुद्ध वैदिक खगोलीय गणना (लाहिरि/चित्रापक्ष अयनांश सहित) का उपयोग किया जाता है।',
  },
  {
    id: 'free-vedic-tools',
    q: 'क्या यहाँ जन्म कुंडली, अष्टकवर्ग और विम्शोत्तरी दशा निःशुल्क देख सकते हैं?',
    a: 'हाँ, त्वरित कुंडली, आज का पंचांग, चौघड़िया, और मुख्य वैदिक उपकरण सीधे ऑनलाइन उपलब्ध हैं।',
  },
  {
    id: 'acharya-consultation',
    q: 'क्या आचार्य से व्यक्तिगत ज्योतिष परामर्श (Consultation) बुक किया जा सकता है?',
    a: 'हाँ, आप /consult पेज से अपनी सुविधानुसार स्लॉट चुनकर ऑनलाइन या व्यक्तिगत परामर्श बुक कर सकते हैं।',
  },
] as const;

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
    <section
      id="faq"
      itemScope
      itemType="https://schema.org/FAQPage"
      className="space-y-6 pt-4"
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd).replace(/</g, '\\u003c') }}
      />
      <div className="text-center space-y-2">
        <h2 className="text-2xl sm:text-3xl font-bold text-foreground">अक्सर पूछे जाने वाले प्रश्न (FAQ)</h2>
        <p className="text-xs sm:text-sm text-muted">
          वैदिक ज्योतिष गणना, कुंडली मिलान और परामर्श से जुड़े प्रमुख प्रश्नों के उत्तर।
        </p>
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        {FAQS.map((item) => (
          <article
            key={item.id}
            itemScope
            itemProp="mainEntity"
            itemType="https://schema.org/Question"
            className="card-vedic p-5 space-y-2"
          >
            <h3 itemProp="name" className="text-sm font-semibold text-amber-300">
              {item.q}
            </h3>
            <div itemScope itemProp="acceptedAnswer" itemType="https://schema.org/Answer">
              <p itemProp="text" className="text-xs sm:text-sm text-text-soft leading-relaxed">
                {item.a}
              </p>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
