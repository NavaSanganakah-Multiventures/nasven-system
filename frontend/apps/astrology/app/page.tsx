import type { Metadata } from 'next';
import { buildPageMetadata } from '@/lib/seo';
import HomeClient from '@/components/HomeClient';

export const metadata: Metadata = buildPageMetadata({
  title: 'NASVEN Jyotish — वैदिक ज्योतिष एवं काल-विधान गणना मंच',
  description:
    'पाराशरी व जैमिनी पद्धति से जन्म कुंडली, पंचांग, षोडशवर्ग, अष्टकवर्ग, विम्शोत्तरी दशा, साढ़े साती व गुण मिलान का स्वदेशी वैदिक गणना मंच।',
  path: '/',
  absoluteTitle: true,
});

export default function HomePage() {
  return <HomeClient />;
}
