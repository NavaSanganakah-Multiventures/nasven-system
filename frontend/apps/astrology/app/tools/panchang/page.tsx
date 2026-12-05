import type { Metadata } from 'next';
import PanchangToolClient from '@/components/PanchangToolClient';
import PanchangSeoContent from '@/components/PanchangSeoContent';
import { getIstDateInfo } from '@/lib/seo';
import { fetchTodayDelhiMuhurat, fetchTodayDelhiPanchang } from '@/lib/server-daily';
import { buildPanchangMetadata } from '@/lib/panchang-seo';

// The page is daily-changing; the public API is edge-cached, so rendering on
// request is cheap and always shows today's tithi.
export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const ist = getIstDateInfo();
  const [panchang, muhurat] = await Promise.all([
    fetchTodayDelhiPanchang(),
    fetchTodayDelhiMuhurat(),
  ]);
  return buildPanchangMetadata({ ist, panchang, muhurat });
}

export default async function PanchangToolPage() {
  const ist = getIstDateInfo();
  const [initialResult, muhurat] = await Promise.all([
    fetchTodayDelhiPanchang(),
    fetchTodayDelhiMuhurat(),
  ]);

  return (
    <PanchangToolClient
      initialResult={initialResult}
      istDateLabel={`${ist.hindiDate} (${ist.weekdayHindi})`}
      istIsoDate={ist.isoDate}
    >
      <PanchangSeoContent ist={ist} panchang={initialResult} muhurat={muhurat} />
    </PanchangToolClient>
  );
}
