import type { Metadata } from 'next';
import { buildPageMetadata, getIstDateInfo } from '@/lib/seo';
import { fetchTodayDelhiMuhurat, fetchTodayDelhiPanchang } from '@/lib/server-daily';
import HomeClient from '@/components/HomeClient';

// Today's panchang must be correct on the very first request after a deploy,
// so the homepage is rendered on demand. The public API response is CDN-cached.
export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const { hindiDate, weekdayHindi } = getIstDateInfo();
  const panchang = await fetchTodayDelhiPanchang();
  const tithi = panchang?.tithi.name;
  const nakshatra = panchang?.nakshatra.name;

  return buildPageMetadata({
    title: 'NASVEN Jyotish — वैदिक ज्योतिष एवं काल-विधान गणना मंच',
    description: tithi
      ? `${hindiDate} (${weekdayHindi}): आज ${tithi} तिथि और ${nakshatra} नक्षत्र। आज का पंचांग, चौघड़िया, राहुकाल, जन्म कुंडली, षोडशवर्ग, विम्शोत्तरी दशा व गुण मिलान की शुद्ध वैदिक गणना।`
      : `${hindiDate} (${weekdayHindi}) आज का पंचांग, चौघड़िया, जन्म कुंडली, षोडशवर्ग, अष्टकवर्ग, विम्शोत्तरी दशा व गुण मिलान का स्वदेशी वैदिक गणना मंच।`,
    path: '/',
    absoluteTitle: true,
  });
}

export default async function HomePage() {
  const ist = getIstDateInfo();
  const [panchang, muhurat] = await Promise.all([
    fetchTodayDelhiPanchang(),
    fetchTodayDelhiMuhurat(),
  ]);

  return (
    <HomeClient
      panchang={panchang}
      muhurat={muhurat}
      dateLabel={`${ist.weekdayHindi}, ${ist.hindiDate}`}
    />
  );
}
