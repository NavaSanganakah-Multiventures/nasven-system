import React from 'react';
import SEO from '../components/SEO';
import { Services } from '../components/SiteComponents';

export default function ServicesPage() {
  return (
    <>
      <SEO 
        title="वैदिक ज्योतिष और खगोलीय गणना सेवाएँ | आचार्य धीरेन्द्र त्रिपाठी"
        description="सटीक खगोलीय गणना, वैदिक ज्योतिष परामर्श, कुंडली मिलान, वास्तु शास्त्र और आध्यात्मिक समाधान। आचार्य पंडित धीरेन्द्र त्रिपाठी द्वारा प्रमाणित ज्योतिषीय सेवाएँ।"
        canonicalPath="/services"
      />
      <main className="pt-20 min-h-screen bg-black">
        <Services />
      </main>
    </>
  );
}
