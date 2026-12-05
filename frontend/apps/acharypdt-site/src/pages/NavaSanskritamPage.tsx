import React from 'react';
import SEO from '../components/SEO';
import { NavaSanskritam } from '../components/SiteComponents';

export default function NavaSanskritamPage() {
  return (
    <>
      <SEO 
        title="नव संस्कृतम् (.ns) | भारतीय तकनीक की नई क्रांति"
        description="नव संस्कृतम् (Nava Sanskritam) - आचार्य पंडित धीरेन्द्र त्रिपाठी द्वारा विकसित विश्व की पहली संस्कृत प्रोग्रामिंग भाषा। .ns एक्सटेंशन और शक्तिशाली नवा इंजन।"
        keywords="नव संस्कृतम्, Nava Sanskritam, .ns language, संस्कृत कोडिंग, स्वदेशी सॉफ्टवेयर, कोडिंग का भविष्य, आचार्य धीरेन्द्र त्रिपाठी"
        canonicalPath="/nava-sanskritam"
      />
      
      <main className="pt-20">
        <NavaSanskritam />
      </main>
    </>
  );
}
