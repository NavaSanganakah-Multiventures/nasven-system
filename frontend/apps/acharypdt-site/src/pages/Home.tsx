import React from 'react';
import SEO, { personSchema, serviceSchema } from '../components/SEO';
import {
  ApproachSection,
  CtaSection,
  FaqSection,
  Hero,
  IntroSection,
  ProcessSection,
  ServicesSection,
  TestimonialsSection,
  WhySection,
} from '../components/HomeSections';

export default function Home() {
  return (
    <>
      <SEO
        title="आचार्य पंडित धीरेन्द्र त्रिपाठी | वैदिक ज्योतिषाचार्य एवं खगोलीय गणितज्ञ"
        description="आचार्य पंडित धीरेन्द्र त्रिपाठी — वैदिक ज्योतिषाचार्य, खगोलीय गणितज्ञ तथा नवसंगणक मल्टीवेंचर्स (OPC) प्रा. लि. के संस्थापक एवं निदेशक। कुंडली विश्लेषण, ज्योतिष परामर्श, मुहूर्त, वास्तु एवं विवाह मिलान के लिए ऑनलाइन और ऑफलाइन परामर्श।"
        canonicalPath="/"
        jsonLd={[personSchema, serviceSchema]}
      />
      <main>
        <Hero />
        <IntroSection />
        <ServicesSection />
        <ApproachSection />
        <ProcessSection />
        <WhySection />
        <TestimonialsSection />
        <FaqSection />
        <CtaSection />
      </main>
    </>
  );
}
