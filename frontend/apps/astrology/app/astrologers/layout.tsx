import type { Metadata } from 'next';
import { buildPageMetadata } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'ज्योतिषी खोजें — सत्यापित वैदिक ज्योतिषी मार्केटप्लेस',
  description:
    'अनुभव, विशेषज्ञता, भाषा और शुल्क के अनुसार सत्यापित वैदिक ज्योतिषी चुनें और अपनी सुविधा के समय-स्लॉट पर परामर्श बुक करें।',
  path: '/astrologers',
});

export default function AstrologersLayout({ children }: { children: React.ReactNode }) {
  return children;
}
