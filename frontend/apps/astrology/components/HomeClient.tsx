import ConsultationBanner from '@/components/ConsultationBanner';
import SeoFaqSection from '@/components/SeoFaqSection';
import VedicJourneySection from '@/components/VedicJourneySection';
import HeroSection from '@/components/home/HeroSection';
import PlansSection from '@/components/home/PlansSection';
import ToolShowcase from '@/components/home/ToolShowcase';
import TrustPillars from '@/components/home/TrustPillars';
import { Container } from '@/components/ui/Container';

export default function HomeClient() {
  return (
    <main>
      <HeroSection />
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
