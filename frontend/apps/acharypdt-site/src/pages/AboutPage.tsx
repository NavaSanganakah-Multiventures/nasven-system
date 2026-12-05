import React from 'react';
import SEO from '../components/SEO';
import { About } from '../components/SiteComponents';

export default function AboutPage() {
  return (
    <>
      <SEO 
        title="परिचय | खगोलीय गणित और वैदिक ज्योतिष के विशेषज्ञ"
        description="आचार्य पंडित धीरेन्द्र त्रिपाठी के बारे में जानें। एक प्रतिष्ठित खगोलीय गणितज्ञ और वैदिक ज्योतिषी, जिन्होंने प्राचीन भारतीय गणितीय सिद्धांतों को आधुनिक विज्ञान के साथ जोड़ा है।"
        canonicalPath="/about"
      />
      <main className="pt-20 min-h-screen bg-black">
        <About />
      </main>
    </>
  );
}
