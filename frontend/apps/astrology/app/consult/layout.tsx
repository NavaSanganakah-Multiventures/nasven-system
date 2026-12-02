import type { Metadata } from 'next';
import { buildPageMetadata } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'आचार्य परामर्श अपॉइंटमेंट (Astrology Consultation)',
  description:
    'शास्त्रीय खगोलीय गणना, विम्शोत्तरी दशा व पाराशरी योगों के आधार पर व्यक्तिगत वैदिक ज्योतिष परामर्श स्लॉट बुक करें।',
  path: '/consult',
});

export default function ConsultLayout({ children }: { children: React.ReactNode }) {
  return children;
}
