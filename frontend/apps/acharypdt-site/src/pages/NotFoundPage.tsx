import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Compass } from 'lucide-react';
import SEO from '../components/SEO';
import { PageHero } from '../components/ui';

export default function NotFoundPage() {
  return (
    <>
      <SEO
        title="पृष्ठ नहीं मिला"
        description="यह पृष्ठ उपलब्ध नहीं है। कृपया होम पर लौटें या परामर्श पृष्ठ देखें।"
        canonicalPath="/404"
        robots="noindex, follow"
      />
      <main>
        <PageHero
          eyebrow="404"
          title={
            <>
              यह पृष्ठ
              <br />
              <span className="text-maroon">नहीं मिला</span>
            </>
          }
          description="संभव है लिंक पुराना हो या पता गलत लिखा गया हो। आप होम पर लौट सकते हैं या सीधे परामर्श बुक कर सकते हैं।"
        >
          <Link to="/" className="btn-primary">
            <ArrowLeft size={16} />
            होम पर लौटें
          </Link>
          <Link to="/services" className="btn-outline">
            <Compass size={16} />
            सेवाएँ देखें
          </Link>
        </PageHero>
      </main>
    </>
  );
}
