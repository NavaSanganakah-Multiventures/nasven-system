import type { Metadata } from 'next';
import { buildPageMetadata, getIstDateInfo } from '@/lib/seo';
import HomeClient from '@/components/HomeClient';

export const dynamic = 'force-dynamic';

export function generateMetadata(): Metadata {
  const { hindiDate, weekdayHindi } = getIstDateInfo();
  return buildPageMetadata({
    title: 'NASVEN Jyotish — वैदिक ज्योतिष एवं काल-विधान गणना मंच',
    description: `${hindiDate} (${weekdayHindi}) आज का पंचांग, चौघड़िया, जन्म कुंडली, षोडशवर्ग, अष्टकवर्ग, विम्शोत्तरी दशा व गुण मिलान का स्वदेशी वैदिक गणना मंच।`,
    path: '/',
    absoluteTitle: true,
  });
}

export default function HomePage() {
  return <HomeClient />;
}
