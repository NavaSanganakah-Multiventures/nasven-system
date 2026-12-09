import type { Metadata } from 'next';
import { buildPageMetadata } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'विम्शोत्तरी दशा कैलकुलेटर (Dasha Calculator) — महादशा व अंतर्दशा',
  description:
    'जन्म विवरण से विम्शोत्तरी दशा कैलकुलेटर — चल रही महादशा-अंतर्दशा, क्रमशः सभी दशाओं की तिथियाँ और दशा-फल विश्लेषण हिंदी में निःशुल्क।',
  path: '/dasha-calculator',
  keywords: ['dasha calculator', 'vimshottari dasha', 'महादशा', 'अंतर्दशा', 'दशा फल'],
});

export default function DashaCalculatorLayout({ children }: { children: React.ReactNode }) {
  return children;
}
