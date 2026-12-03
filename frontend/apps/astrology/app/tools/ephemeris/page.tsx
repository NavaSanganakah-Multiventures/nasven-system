import EphemerisToolClient from '@/components/EphemerisToolClient';
import { getIstDateInfo } from '@/lib/seo';
import { fetchTodayDelhiEphemeris } from '@/lib/server-daily';

export const dynamic = 'force-dynamic';

export default async function EphemerisToolPage() {
  const ist = getIstDateInfo();
  const { ephemeris, mandochch } = await fetchTodayDelhiEphemeris();

  return (
    <EphemerisToolClient
      initialEphemeris={ephemeris}
      initialMandochch={mandochch}
      istDateLabel={`${ist.hindiDate} (${ist.weekdayHindi})`}
      istIsoDate={ist.isoDate}
      istYear={ist.year}
      istMonth={ist.month}
      istDay={ist.day}
    />
  );
}
