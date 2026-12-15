import dynamic from 'next/dynamic';
import HeroSection from '@/components/home/HeroSection';
import { Container } from '@/components/ui/Container';
const ConsultationBanner = dynamic(() => import('@/components/ConsultationBanner'), { ssr: true });
const SeoFaqSection = dynamic(() => import('@/components/SeoFaqSection'), { ssr: true });
const VedicJourneySection = dynamic(() => import('@/components/VedicJourneySection'), { ssr: true });
const PlansSection = dynamic(() => import('@/components/home/PlansSection'), { ssr: true });
const ToolShowcase = dynamic(() => import('@/components/home/ToolShowcase'), { ssr: true });
const TrustPillars = dynamic(() => import('@/components/home/TrustPillars'), { ssr: true });
import type { PanchangResult } from '@/lib/types';
import type { AdvancedMuhurtaData } from '@/lib/server-daily';

export default function HomeClient({
  panchang,
  muhurat,
  dateLabel,
}: {
  panchang: PanchangResult | null;
  muhurat: AdvancedMuhurtaData | null;
  dateLabel: string;
}) {
  return (
    <main>
      <HeroSection panchang={panchang} muhurat={muhurat} dateLabel={dateLabel} />
      <Container className="space-y-14 py-12 sm:space-y-20 sm:py-16">
        <VedicJourneySection />
        <ToolShowcase />
        <ConsultationBanner />
        <TrustPillars />
        <PlansSection />
        <SeoFaqSection />
      </Container>
    </main>
  );
}
