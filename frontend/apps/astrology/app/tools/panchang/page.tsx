import PanchangToolClient from '@/components/PanchangToolClient';
import { getIstDateInfo } from '@/lib/seo';
import { fetchTodayDelhiPanchang } from '@/lib/server-daily';

export const dynamic = 'force-dynamic';

export default async function PanchangToolPage() {
  const ist = getIstDateInfo();
  const initialResult = await fetchTodayDelhiPanchang();

  return (
    <PanchangToolClient
      initialResult={initialResult}
      istDateLabel={`${ist.hindiDate} (${ist.weekdayHindi})`}
      istYear={ist.year}
      istMonth={ist.month}
      istDay={ist.day}
    />
  );
}
