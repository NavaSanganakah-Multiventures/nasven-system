import type { Metadata } from 'next';
import { buildPageMetadata } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'फ्री ऑनलाइन कुंडली (Free Kundli) — वैदिक जन्मपत्रिका हिंदी में',
  description:
    'अपनी फ्री ऑनलाइन कुंडली बनाएँ — लग्न कुंडली, ग्रह स्पष्ट, नवमांश व षोडशवर्ग, अष्टकवर्ग बिंदु, योग और विम्शोत्तरी दशा सहित प्रमाणिक वैदिक जन्मपत्रिका हिंदी में।',
  path: '/free-kundli',
  keywords: ['free kundli', 'online kundli in hindi', 'janam kundli', 'जन्मपत्रिका', 'कुंडली चार्ट'],
});

export default function FreeKundliLayout({ children }: { children: React.ReactNode }) {
  return children;
}
