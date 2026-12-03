import WeatherToolClient from '@/components/WeatherToolClient';
import { getIstDateInfo } from '@/lib/seo';
import { fetchTodayDelhiWeather } from '@/lib/server-daily';

export const dynamic = 'force-dynamic';

export default async function WeatherToolPage() {
  const ist = getIstDateInfo();
  const { defaultDateIST, rain, nadi } = await fetchTodayDelhiWeather();

  return (
    <WeatherToolClient
      initialRain={rain}
      initialNadi={nadi}
      defaultDateIST={defaultDateIST}
      istDateLabel={`${ist.hindiDate} (${ist.weekdayHindi})`}
    />
  );
}
