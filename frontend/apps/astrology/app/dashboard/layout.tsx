import type { Metadata } from 'next';
import { buildPageMetadata } from '@/lib/seo';

export const metadata: Metadata = {
  ...buildPageMetadata({
    title: 'डैशबोर्ड — NASVEN Jyotish',
    description: 'अपनी सहेजी गई कुंडलियाँ, योजना व उपयोग विवरण देखें।',
    path: '/dashboard',
  }),
  robots: { index: false, follow: false },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
