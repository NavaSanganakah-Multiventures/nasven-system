import { EcosystemProject } from './types';

export const ECOSYSTEM_PROJECTS: EcosystemProject[] = [
  {
    id: 'education',
    title: 'Educational Platforms & Computational Linguistics',
    subtitle: 'LMS, Live Classes, Paninian Sanskrit & Computer Science',
    category: 'education',
    tag: 'Education',
    badgeColor: 'border-emerald-500/40 text-emerald-400 bg-emerald-500/10',
    claimStatus: 'BETA',
    description:
      'Next-generation learning ecosystem integrating Paninian algorithmic Sanskrit computational grammar with modern system architecture, LMS, and live interactive classrooms.',
    longDescription:
      'Nasven Education bridges ancient computational linguistics with 21st-century software engineering. Inspired by NavaSanganakah\'s foundational educational works including the structured "45 Days Sanskrit Grammar" framework and Yagya Ashram initiatives, the platform delivers low-latency interactive video streaming, automated AST parsing, and collaborative code sandboxes. Status: BETA — running with a limited cohort; throughput and reliability are not yet measured.',
    features: [
      'Interactive live classroom streaming (target sub-500ms — not yet measured at scale)',
      'Computational Sanskrit Grammar, AST compilation & Paninian logic engines',
      'Multi-tenant institution LMS with progress tracking and verifiable credentials',
      'Integrated real-time coding playgrounds for C++, Rust, Python, and Web development'
    ],
    specs: [
      { label: 'Latency', value: 'Not measured', status: 'ROADMAP' },
      { label: 'Active Learners', value: 'Limited cohort', status: 'BETA' },
      { label: 'Architecture', value: 'Next.js + WebRTC (in repo)', status: 'BETA' },
      { label: 'Linguistic Engine', value: 'Paninian AST (in development)', status: 'ROADMAP' }
    ],
    techStack: ['Next.js', 'WebRTC', 'Edge Workers', 'Tailwind CSS', 'Sanskrit Lexicon AST'],
    metrics: 'Stream reliability: not yet measured'
  },
  {
    id: 'cloud',
    title: 'Cloud Infrastructure & Serverless APIs',
    subtitle: 'Scalable Edge Solutions, Sovereign Runtimes & Distributed State',
    category: 'cloud',
    tag: 'Cloud',
    badgeColor: 'border-cyan-500/40 text-cyan-400 bg-cyan-500/10',
    claimStatus: 'ROADMAP',
    description:
      'Planned distributed serverless runtime. Today the public site is served from Cloudflare\'s edge network and the production core runs on a single sovereign VPS in India — our own runtime is not built yet.',
    longDescription:
      'Nasven Cloud is a roadmap, not a running platform. What exists today: one sovereign production VPS in India (Caddy + PM2 + PostgreSQL) behind Cloudflare\'s global network. The 310+ edge locations belong to Cloudflare, not to us, and are credited as such. Our own scale-to-zero runtime, distributed relational layer and geo-replication are planned.',
    features: [
      'Target sub-8ms cold starts — our own runtime is not built yet (ROADMAP)',
      'Single PostgreSQL node today; automatic geo-replication is planned (ROADMAP)',
      'Zero-configuration CI/CD deployments and dynamic routing',
      'Comprehensive telemetry, security firewalls, and enterprise access policies'
    ],
    specs: [
      { label: 'Cold Start', value: 'Target < 8ms — not built', status: 'ROADMAP' },
      { label: 'Edge Locations', value: "Cloudflare's 310+ PoPs", status: 'LIVE' },
      { label: 'Throughput', value: 'Not measured', status: 'ROADMAP' },
      { label: 'Availability', value: 'No SLA measured yet', status: 'ROADMAP' }
    ],
    techStack: ['Serverless Runtime', 'Distributed SQL', 'Global Object Store', 'TypeScript', 'Edge Gateway'],
    metrics: 'Availability: no measured SLA yet'
  },
  {
    id: 'social',
    title: 'Real-Time Communications & Media Automation',
    subtitle: 'Encrypted Networks, WhatsApp CRM, IVR Calling & Collaboration',
    category: 'social',
    tag: 'Communications',
    badgeColor: 'border-indigo-500/40 text-indigo-400 bg-indigo-500/10',
    claimStatus: 'BETA',
    description:
      'Stateful real-time communication networks featuring distributed state actors, automated CRM pipelines, low-latency audio/video calling, and community collaboration.',
    longDescription:
      'Nasven Communications combines high-throughput messaging, automated SIM/IVR calling solutions, and enterprise WhatsApp integration with stateful real-time WebSockets. Built for organizations that require tamper-proof privacy, zero-leak communication channels, and automated customer interaction workflows.',
    features: [
      'Persistent WebSocket sync using stateful edge coordination',
      'Enterprise WhatsApp Business CRM integration and automated event webhooks',
      'Ultra-fast audio/video calling with WebRTC and intelligent ringing state',
      'Privacy model designed for zero-leak; end-to-end verification is not implemented yet (ROADMAP)'
    ],
    specs: [
      { label: 'Sync Latency', value: 'Not measured', status: 'ROADMAP' },
      { label: 'Encryption', value: 'TLS in transit; E2EE not yet built', status: 'BETA' },
      { label: 'Automation', value: 'CRM webhooks (WhatsApp simulated)', status: 'BETA' },
      { label: 'Concurrent Conns', value: 'Not measured', status: 'ROADMAP' }
    ],
    techStack: ['Stateful Actors', 'WebSockets', 'WebRTC Calls', 'CRM Gateway', 'React 19'],
    metrics: 'Synchronized state: not yet measured'
  },
  {
    id: 'ai',
    title: 'AI, Surya Siddhantic SDKs & Autonomous Systems',
    subtitle: 'Algorithmic Mathematical Engines, Astronomical SDKs & Multi-Agents',
    category: 'ai',
    tag: 'AI & SDKs',
    badgeColor: 'border-purple-500/40 text-purple-400 bg-purple-500/10',
    claimStatus: 'BETA',
    description:
      'Autonomous agentic workflows, contextual reasoning engines, and indigenous mathematical AI SDKs grounded in ancient computational principles.',
    longDescription:
      'Pioneering true technological self-reliance, Nasven AI develops specialized algorithmic engines including the Nava-Astro mathematical SDK—calculating complex celestial coordinates using precise Surya Siddhantic mathematical models. Combined with autonomous multi-agent reasoning, it eliminates reliance on restrictive black-box APIs.',
    features: [
      'Indigenous mathematical calculation engines and astronomical algorithms',
      'Multi-agent orchestration runtimes for complex operational workflows',
      'Secure server-side API proxies with grounded contextual validation',
      'Digital integrity auditing inspired by ethical anti-fraud governance'
    ],
    specs: [
      { label: 'Algorithm Base', value: 'Lahiri ayanamsa + astronomy engine', status: 'LIVE' },
      { label: 'Reasoning Runtimes', value: 'Provider models + agent workflows', status: 'BETA' },
      { label: 'Context Window', value: "Provider limit (Gemini), not ours", status: 'BETA' },
      { label: 'Compliance', value: 'Zero-retention: not verified', status: 'ROADMAP' }
    ],
    techStack: ['Nava-Astro SDK', 'Gemini Models', 'Agent Workflows', 'Vector Embeddings', 'Next.js'],
    metrics: 'Grounded on computed data, not guesses'
  }
];
