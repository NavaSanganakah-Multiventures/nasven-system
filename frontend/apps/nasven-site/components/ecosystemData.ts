import { EcosystemProject } from './types';

/**
 * The four public pillars, aligned to what actually runs in production
 * (startup-readiness audit 2026-12-13): three live consumer products plus
 * the computational engines behind them. Legacy generic pillars
 * (LMS/Cloud/Social) were retired under Rule 20 (Vedic + Core focus).
 */
export const ECOSYSTEM_PROJECTS: EcosystemProject[] = [
  {
    id: 'astrology',
    title: 'Nasven Astrology',
    subtitle: 'Vedic astrology, consultations & saved charts',
    category: 'astrology',
    tag: 'Astrology',
    badgeColor: 'border-amber-500/40 text-amber-400 bg-amber-500/10',
    claimStatus: 'LIVE',
    description:
      'Sovereign Vedic astrology platform — kundli, dasha, gocahr, panchang and muhurta computed from ephemerides, with astrologer consultations and a saved-chart dashboard.',
    longDescription:
      'Our flagship product. Classical calculations (Lahiri and six other ayanamsas, topocentric frames) run as pure TypeScript in the core API; paid deep-report PDFs are rendered asynchronously by the Python heavy worker. Consultations include slot booking, Razorpay-backed payments and callback scheduling. Every output is research computation, not prediction — see the research notice on every result.',
    features: [
      'Kundli, dasha, gocahr, panchang and muhurta calculators (21+ tools)',
      'Consultations with verified astrologers — booking, payment and tracking',
      'Saved kundli dashboard with private, per-account storage'
    ],
    specs: [
      { label: 'Deployment', value: 'Cloudflare Workers + own VPS API', status: 'LIVE' },
      { label: 'Database', value: 'PostgreSQL (Neon)', status: 'LIVE' },
      { label: 'Auth', value: 'Nasven SSO (OIDC)', status: 'LIVE' }
    ],
    techStack: ['Next.js', 'Hono', 'PostgreSQL', 'Cloudflare Workers'],
    metrics: 'Live at astrology.nasven.com',
    url: 'https://astrology.nasven.com'
  },
  {
    id: 'yagya',
    title: 'Yagya Ashram',
    subtitle: 'Panchang, muhurta & sankalp for the Suthaliya ashram',
    category: 'yagya',
    tag: 'Yagya Ashram',
    badgeColor: 'border-orange-500/40 text-orange-400 bg-orange-500/10',
    claimStatus: 'LIVE',
    description:
      'The digital home of Yagya Ashram, Suthaliya — daily panchang, homa muhurta and sankalp registration with token-based tracking for devotees.',
    longDescription:
      'A public-interest portal for the ashram: daily panchang, auspicious-time (muhurta) guidance for homa and ceremonies, and sankalp registration whose status devotees can look up with their token and phone number. Run by the same company, on the same sovereign stack as every other Nasven product.',
    features: [
      'Daily panchang and homa muhurta published for the ashram calendar',
      'Sankalp registration with token + phone status lookup',
      'Bilingual Hindi/English pages for devotees'
    ],
    specs: [
      { label: 'Deployment', value: 'Cloudflare Workers + own VPS API', status: 'LIVE' },
      { label: 'Database', value: 'PostgreSQL (Neon)', status: 'LIVE' },
      { label: 'Languages', value: 'Hindi + English', status: 'LIVE' }
    ],
    techStack: ['Next.js', 'Hono', 'PostgreSQL'],
    metrics: 'Live at www.yagyaashram.com',
    url: 'https://www.yagyaashram.com'
  },
  {
    id: 'publishing',
    title: 'Vartalekh',
    subtitle: 'Author publishing platform for editorial voices',
    category: 'publishing',
    tag: 'Publishing',
    badgeColor: 'border-emerald-500/40 text-emerald-400 bg-emerald-500/10',
    claimStatus: 'LIVE',
    description:
      'A publishing platform where authors maintain profiles and publish articles by category — with live updates for readers.',
    longDescription:
      'Vartalekh gives independent authors a home: public author pages, categorised articles with rich text, and publisher onboarding. Reader-facing pages are server-rendered for search; authoring is invitation-based and authenticated through Nasven SSO.',
    features: [
      'Author profiles, categories and long-form articles',
      'Publisher onboarding with verified accounts',
      'Live reader updates without page reloads'
    ],
    specs: [
      { label: 'Deployment', value: 'Cloudflare Workers + own VPS API', status: 'LIVE' },
      { label: 'Database', value: 'PostgreSQL (Neon)', status: 'LIVE' },
      { label: 'Auth', value: 'Nasven SSO (OIDC)', status: 'LIVE' }
    ],
    techStack: ['Next.js', 'Hono', 'PostgreSQL'],
    metrics: 'Live at vartalekh.in',
    url: 'https://vartalekh.in'
  },
  {
    id: 'engines',
    title: 'Computational Engines & SDKs',
    subtitle: 'Nava-Astro ephemeris, Paninian parser, Vedic OS kernels',
    category: 'engines',
    tag: 'Engines',
    badgeColor: 'border-purple-500/40 text-purple-400 bg-purple-500/10',
    claimStatus: 'BETA',
    description:
      'The pure-TypeScript calculation engines powering every product above: ayanamsa-accurate ephemeris, a deterministic Paninian grammar parser, and Vedic OS muhurta/triguna kernels.',
    longDescription:
      'One codebase, three runtimes: the same engines run in the VPS API, in Cloudflare Workers and inside the offline Android app (pure Dart port) — tested against BPHS invariants in CI. Public SDK packaging is still in beta; the engines themselves are in daily production use across all Nasven products.',
    features: [
      'Nava-Astro: Lahiri + 6 other ayanamsas, topocentric frames, BPHS-verified tables',
      'Paninian parser: deterministic CFG parsing without catastrophic backtracking',
      'Vedic OS kernels: muhurta (Choghadiya/Hora) and triguna psychometrics'
    ],
    specs: [
      { label: 'Algorithm base', value: 'Surya Siddhanta + Lahiri ayanamsa', status: 'LIVE' },
      { label: 'Runtime', value: 'TypeScript (VPS + Workers) + Dart (offline app)', status: 'LIVE' },
      { label: 'Public SDK', value: 'In packaging (BETA)', status: 'BETA' }
    ],
    techStack: ['TypeScript', 'Astronomy Engine', 'Python (PDF worker)', 'Dart'],
    metrics: 'Grounded on computed data, not guesses'
  }
];
