import type { Metadata } from 'next';
import { buildPageMetadata } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'योजनाएँ, सदस्यता एवं PDF रिपोर्ट शुल्क (Pricing)',
  description:
    'विद्यार्थियों, जिज्ञासुओं और पेशेवर ज्योतिषाचार्यों के लिए मासिक सदस्यता योजनाएँ व एकल जन्मपत्रिका PDF रिपोर्ट।',
  path: '/pricing',
});

export default function PricingLayout({ children }: { children: React.ReactNode }) {
  return children;
}
