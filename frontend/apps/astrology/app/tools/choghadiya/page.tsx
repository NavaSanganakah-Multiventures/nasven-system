import ChoghadiyaToolClient from '@/components/ChoghadiyaToolClient';
import { getIstDateInfo } from '@/lib/seo';
import { fetchTodayDelhiChoghadiya } from '@/lib/server-daily';

export const dynamic = 'force-dynamic';

export default async function ChoghadiyaToolPage() {
  const ist = getIstDateInfo();
  const initialData = await fetchTodayDelhiChoghadiya();

  return (
    <ChoghadiyaToolClient
      initialData={initialData}
      istDateLabel={`${ist.hindiDate} (${ist.weekdayHindi})`}
      istIsoDate={ist.isoDate}
      istYear={ist.year}
      istMonth={ist.month}
      istDay={ist.day}
    />
  );
}
