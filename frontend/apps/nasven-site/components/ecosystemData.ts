import { EcosystemProject } from './types';

export const ECOSYSTEM_PROJECTS: EcosystemProject[] = [
  {
    id: 'education',
    title: 'Educational Platforms & Computational Linguistics',
    subtitle: 'LMS, Live Classes, Paninian Sanskrit & Computer Science',
    category: 'education',
    tag: 'Live Enterprise',
    badgeColor: 'border-emerald-500/40 text-emerald-400 bg-emerald-500/10',
    description:
      'Next-generation learning ecosystem integrating Paninian algorithmic Sanskrit computational grammar with modern system architecture, LMS, and live interactive classrooms.',
    longDescription:
      'Nasven Education bridges ancient computational linguistics with 21st-century software engineering. Inspired by NavaSanganakah\'s foundational educational works including the structured "45 Days Sanskrit Grammar" framework and Yagya Ashram initiatives, the platform delivers zero-latency interactive video streaming, automated AST parsing, and collaborative code sandboxes.',
    features: [
      'Interactive Live Classroom streaming with sub-500ms global latency',
      'Computational Sanskrit Grammar, AST compilation & Paninian logic engines',
      'Multi-tenant institution LMS with progress tracking and verifiable credentials',
      'Integrated real-time coding playgrounds for C++, Rust, Python, and Web development'
    ],
    specs: [
      { label: 'Latency', value: '< 450ms Global' },
      { label: 'Active Learners', value: '45,000+' },
      { label: 'Architecture', value: 'Edge CDN + Real-time WebRTC' },
      { label: 'Linguistic Engine', value: 'Panini AST v3.2' }
    ],
    techStack: ['Next.js', 'WebRTC', 'Edge Workers', 'Tailwind CSS', 'Sanskrit Lexicon AST'],
    metrics: '99.98% Stream Reliability'
  },
  {
    id: 'cloud',
    title: 'Cloud Infrastructure & Serverless APIs',
    subtitle: 'Scalable Edge Solutions, Sovereign Runtimes & Distributed State',
    category: 'cloud',
    tag: 'Core Infrastructure',
    badgeColor: 'border-cyan-500/40 text-cyan-400 bg-cyan-500/10',
    description:
      'High-performance distributed serverless runtime delivering instant edge execution, relational distributed state synchronization, and zero-cold-start compute fabrics.',
    longDescription:
      'Engineered for mission-critical reliability, Nasven Cloud delivers resilient edge micro-services distributed over 310+ global PoPs. Eliminate traditional infrastructure maintenance with automated scale-to-zero compute, unified API gateways, and distributed transactional consistency.',
    features: [
      'Sub-8ms global edge cold starts with instant micro-runtime instantiation',
      'Distributed relational data storage with automatic geo-replication',
      'Zero-configuration CI/CD deployments and dynamic routing',
      'Comprehensive telemetry, security firewalls, and enterprise access policies'
    ],
    specs: [
      { label: 'Cold Start', value: '< 8ms worldwide' },
      { label: 'Edge Locations', value: '310+ Global PoPs' },
      { label: 'Throughput', value: '1.2M req/sec peak' },
      { label: 'Availability', value: '99.999% SLA' }
    ],
    techStack: ['Serverless Runtime', 'Distributed SQL', 'Global Object Store', 'TypeScript', 'Edge Gateway'],
    metrics: '99.999% Enterprise SLA'
  },
  {
    id: 'social',
    title: 'Real-Time Communications & Media Automation',
    subtitle: 'Encrypted Networks, WhatsApp CRM, IVR Calling & Collaboration',
    category: 'social',
    tag: 'Enterprise Beta',
    badgeColor: 'border-indigo-500/40 text-indigo-400 bg-indigo-500/10',
    description:
      'Stateful real-time communication networks featuring distributed state actors, automated CRM pipelines, low-latency audio/video calling, and community collaboration.',
    longDescription:
      'Nasven Communications combines high-throughput messaging, automated SIM/IVR calling solutions, and enterprise WhatsApp integration with stateful real-time WebSockets. Built for organizations that require tamper-proof privacy, zero-leak communication channels, and automated customer interaction workflows.',
    features: [
      'Persistent WebSocket sync using stateful edge coordination',
      'Enterprise WhatsApp Business CRM integration and automated event webhooks',
      'Ultra-fast audio/video calling with WebRTC and intelligent ringing state',
      'Zero-leak privacy models with client-side end-to-end cryptographic verification'
    ],
    specs: [
      { label: 'Sync Latency', value: '< 12ms WebSocket' },
      { label: 'Encryption', value: 'AES-GCM-256 E2EE' },
      { label: 'Automation', value: 'CRM & IVR Webhooks' },
      { label: 'Concurrent Conns', value: '500k+ per cluster' }
    ],
    techStack: ['Stateful Actors', 'WebSockets', 'WebRTC Calls', 'CRM Gateway', 'React 19'],
    metrics: 'Sub-12ms Synchronized State'
  },
  {
    id: 'ai',
    title: 'AI, Surya Siddhantic SDKs & Autonomous Systems',
    subtitle: 'Algorithmic Mathematical Engines, Astronomical SDKs & Multi-Agents',
    category: 'ai',
    tag: 'Autonomous Systems',
    badgeColor: 'border-purple-500/40 text-purple-400 bg-purple-500/10',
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
      { label: 'Algorithm Base', value: 'Surya Siddhanta + AST' },
      { label: 'Reasoning Runtimes', value: 'Hybrid Multi-Agent' },
      { label: 'Context Window', value: 'Up to 2M tokens' },
      { label: 'Compliance', value: 'Zero-Retention Verified' }
    ],
    techStack: ['Nava-Astro SDK', 'Gemini Models', 'Agent Workflows', 'Vector Embeddings', 'Next.js'],
    metrics: 'Production-Grounded AI'
  }
];
