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
      'Complete 21-tool Vedic astronomy suite — seven ayanamsa systems, kundli/dasha/gocahr calculators, astrologer consultations, and async PDF Janma Patrika generation.',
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
    id: 'offline',
    title: 'Nasven Offline Mobile Engine',
    subtitle: '100% air-gapped Flutter/Dart Jyotish app',
    category: 'offline',
    tag: 'Offline Mobile',
    badgeColor: 'border-sky-500/40 text-sky-400 bg-sky-500/10',
    claimStatus: 'LIVE',
    description:
      'The complete Jyotish calculation engine on Android with zero network permission in release builds — local SQLite, encrypted backups, optional delta-sync with your Nasven account.',
    longDescription:
      'Practice anywhere, even fully offline: the same deterministic ephemeris core (pure Dart port) computes kundli, panchang and dasha on-device against local SQLite. No account, no ads, no analytics. Optional encrypted backups and delta-sync with the web platform when a connection is available.',
    features: [
      'Full chart suite offline — no INTERNET permission in release builds',
      'Local SQLite client records with AES-256-GCM encrypted backup export',
      'Optional delta-sync with Nasven account when connectivity returns'
    ],
    specs: [
      { label: 'Platform', value: 'Android (Flutter/Dart)', status: 'LIVE' },
      { label: 'Storage', value: 'Local SQLite, encrypted backups', status: 'LIVE' },
      { label: 'Network', value: 'None required (air-gapped)', status: 'LIVE' }
    ],
    techStack: ['Flutter', 'Dart', 'SQLite'],
    metrics: 'Live on Google Play (NASVEN Jyotish — Offline)',
    url: 'https://play.google.com/store/apps/details?id=com.nasven.astrology.offline'
  }
];
