import type { Metadata } from 'next';
import { buildPageMetadata } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'कुंडली मिलान (Kundli Matching) — 36 गुण व मंगल दोष जाँच निःशुल्क',
  description:
    'अष्टकूट विधि से निःशुल्क कुंडली मिलान — 36 में से गुण, नाड़ी-भकूट-गण दोष, मंगल दोष व परिहार सहित सटीक वैदिक गणना हिंदी में।',
  path: '/kundli-matching',
  keywords: ['kundli matching', 'गुण मिलान', 'ashtakoota', 'मंगल दोष', 'विवाह मिलान'],
});

export default function KundliMatchingLayout({ children }: { children: React.ReactNode }) {
  return children;
}
