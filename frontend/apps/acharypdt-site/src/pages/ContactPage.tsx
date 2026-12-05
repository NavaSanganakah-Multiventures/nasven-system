import React from 'react';
import SEO from '../components/SEO';
import { Contact } from '../components/SiteComponents';

export default function ContactPage() {
  return (
    <>
      <SEO 
        title="संपर्क करें | आचार्य पंडित धीरेन्द्र त्रिपाठी आधिकारिक संपर्क"
        description="आचार्य पंडित धीरेन्द्र त्रिपाठी से संपर्क करें। ज्योतिषीय परामर्श, खगोलीय गणना, वास्तु शास्त्र या 'नव संस्कृतम्' प्रोग्रामिंग भाषा के बारे में पूछताछ के लिए।"
        canonicalPath="/contact"
      />
      <main className="pt-20 min-h-screen bg-black">
        <Contact />
      </main>
    </>
  );
}
