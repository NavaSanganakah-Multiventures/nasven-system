import React from 'react';
import SEO from '../components/SEO';
import { BookingCalendar, AstrologyInsight } from '../components/SiteComponents';

export default function BookingPage() {
  return (
    <>
      <SEO 
        title="ज्योतिष परामर्श हेतु अपॉइंटमेंट बुक करें | आचार्य धीरेन्द्र त्रिपाठी"
        description="आचार्य पंडित धीरेन्द्र त्रिपाठी के साथ व्यक्तिगत वैदिक ज्योतिष और खगोलीय परामर्श के लिए समय स्लॉट बुक करें। सटीक भविष्यवाणियों के लिए आज ही संपर्क करें।"
        canonicalPath="/booking"
      />
      <main className="pt-20 min-h-screen bg-black">
        <BookingCalendar />
        <AstrologyInsight />
      </main>
    </>
  );
}
