import type { Metadata } from 'next';
import { buildPageMetadata } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'आज का पंचांग (Aaj Ka Panchang) — तिथि, नक्षत्र, शुभ समय व चौघड़िया',
  description:
    'आज का दैनिक पंचांग — तिथि, वार, नक्षत्र, योग, करण, राहुकाल, अभिजीत मुहूर्त, दिशाशूल और चौघड़िया सहित शुभ-अशुभ समय हिंदी में।',
  path: '/aaj-ka-panchang',
  keywords: ['aaj ka panchang', 'दैनिक पंचांग', 'राहुकाल', 'अभिजीत मुहूर्त', 'चौघड़िया'],
});

export default function AajKaPanchangLayout({ children }: { children: React.ReactNode }) {
  return children;
}
