import Link from 'next/link';
import { Sparkles } from 'lucide-react';
import QuickKundliHero from '@/components/QuickKundliHero';
import LivePanchangWidget from '@/components/LivePanchangWidget';
import ResearchOutputNotice from '@/components/ResearchOutputNotice';
import { Badge } from '@/components/ui/Badge';
import { buttonVariants } from '@/components/ui/Button';
import { Container } from '@/components/ui/Container';
import type { PanchangResult } from '@/lib/types';
import type { AdvancedMuhurtaData } from '@/lib/server-daily';

const STATS = [
  { value: '21+', label: 'शास्त्रीय उपकरण' },
  { value: '47', label: 'गणना API' },
  { value: 'D1–D60', label: 'षोडशवर्ग' },
  { value: '100%', label: 'स्वदेशी इंजन' },
];

export default function HeroSection({
  panchang,
  muhurat,
  dateLabel,
}: {
  panchang: PanchangResult | null;
  muhurat: AdvancedMuhurtaData | null;
  dateLabel: string;
}) {
  return (
    <section className="relative overflow-hidden border-b border-line/60">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-64 hero-glow"
      />
      <Container className="relative space-y-7 py-10 text-center sm:py-14">
        <Badge tone="accent" className="mx-auto px-4 py-1.5 text-[11px]">
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          यत् पिण्डे तत् ब्रह्माण्डे · दृक्-गणित परिशुद्धता · संप्रभु स्वदेशी मंच
        </Badge>

        <h1 className="mx-auto max-w-4xl text-3xl font-extrabold leading-tight tracking-tight text-foreground sm:text-4xl md:text-5xl lg:text-6xl">
          वैदिक ज्योतिष का{' '}
          <span className="text-gradient-vedic">सम्पूर्ण शास्त्रीय गणना मंच</span>
        </h1>

        <p className="mx-auto max-w-2xl text-sm leading-relaxed text-muted md:text-base">
          पाराशरी व जैमिनी पद्धति से लग्न, नवमांश, षड्बल, अष्टकवर्ग, विम्शोत्तरी दशा, साढ़े साती व
          पंचांग — शत-प्रतिशत शास्त्रीय प्रामाणिकता एवं आधुनिक खगोलीय गणित के साथ।
        </p>

        <div className="flex flex-wrap items-center justify-center gap-3">
          <Link href="/tools/astro" className={buttonVariants({ size: 'lg' })}>
            अपनी कुंडली बनाएं
          </Link>
          <Link
            href="/tools"
            className={buttonVariants({ variant: 'secondary', size: 'lg' })}
          >
            सभी 21 उपकरण देखें
          </Link>

          <Link
            href="https://consult.astro.nasven.com"
            className={buttonVariants({ variant: 'secondary', size: 'lg' })}
          >
            परामर्श बुक करें
          </Link>
        </div>

        <dl className="mx-auto grid max-w-3xl grid-cols-2 gap-3 sm:grid-cols-4">
          {STATS.map((stat) => (
            <div
              key={stat.label}
              className="rounded-xl border border-line bg-surface/70 px-3 py-3 backdrop-blur-sm"
            >
              <dt className="text-lg font-bold text-accent">{stat.value}</dt>
              <dd className="text-[11px] text-muted">{stat.label}</dd>
            </div>
          ))}
        </dl>

        <div className="pt-2">
          <QuickKundliHero />
        </div>

        <div className="mx-auto max-w-4xl space-y-3 pt-2 text-left">
          <LivePanchangWidget panchang={panchang} muhurat={muhurat} dateLabel={dateLabel} />
          <ResearchOutputNotice id="research-output-notice" />
        </div>
      </Container>
    </section>
  );
}
