/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Sovereign Monorepo VPS Production Port Allocation & Service Topology
 * 100% Zero-Vendor-Lock-In | Multi-Port VPS Isolation Architecture
 */

export interface VpsServiceConfig {
  id: string;
  name: string;
  category: 'frontend' | 'backend' | 'worker' | 'media' | 'database';
  port: number;
  protocol: 'HTTP' | 'HTTPS' | 'TCP' | 'UDP' | 'WS';
  subdomain: string;
  internalHost: string;
  directory: string;
  runtime: 'Node.js 22' | 'Next.js 15' | 'Python 3.11' | 'Go/Binary' | 'PostgreSQL 16';
  pm2ProcessName?: string;
  description: string;
  status: 'running' | 'idle' | 'standby';
}

export const SOVEREIGN_VPS_PORT_TOPOLOGY: VpsServiceConfig[] = [
  {
    id: 'core-api',
    name: 'NASVEN Core API Gateway',
    category: 'backend',
    port: 3000,
    protocol: 'HTTP',
    subdomain: 'api.nasven.com',
    internalHost: '127.0.0.1:3000',
    directory: 'backend/services/core-api',
    runtime: 'Node.js 22',
    pm2ProcessName: 'nasven-core-api',
    description: 'Central REST Gateway with Hono.js engine, RBAC auth and multi-tenant schema routing',
    status: 'running',
  },
  {
    id: 'admin-portal',
    name: 'Superadmin Master Console',
    category: 'frontend',
    port: 3100,
    protocol: 'HTTP',
    subdomain: 'admin.nasven.com',
    internalHost: '127.0.0.1:3100',
    directory: 'frontend/apps/admin',
    runtime: 'Next.js 15',
    pm2ProcessName: 'nasven-admin-portal',
    description: 'Master Superadmin Control Panel for plans, tenants, dual-zone SMTP, and DB audits',
    status: 'running',
  },
  {
    id: 'web-portal',
    name: 'NASVEN Sovereign Public Portal',
    category: 'frontend',
    port: 3001,
    protocol: 'HTTP',
    subdomain: 'nasven.com / www.nasven.com',
    internalHost: '127.0.0.1:3001',
    directory: 'frontend/apps/nasven-site',
    runtime: 'Next.js 15',
    pm2ProcessName: 'nasven-site',
    description: 'Public landing page, brand portal, corporate documentation, and self-service registration',
    status: 'running',
  },
  {
    id: 'astrology-app',
    name: 'Vedic Astrology & Jyotish',
    category: 'frontend',
    port: 3104,
    protocol: 'HTTP',
    subdomain: 'astro.nasven.com',
    internalHost: '127.0.0.1:3104',
    directory: 'frontend/apps/astrology',
    runtime: 'Next.js 15',
    pm2ProcessName: 'nasven-app-astrology',
    description: 'Drik Panchang, Kundli calculations, planetary ephemeris visualizer, and computational ephemeris engine',
    status: 'running',
  },
  {
    id: 'yagya-ashram-app',
    name: 'Yagya Ashram Portal',
    category: 'frontend',
    port: 3105,
    protocol: 'HTTP',
    subdomain: 'www.yagyaashram.com',
    internalHost: '127.0.0.1:3105',
    directory: 'frontend/apps/yagya-ashram',
    runtime: 'Next.js 15',
    pm2ProcessName: 'nasven-app-yagya-ashram',
    description: 'यज्ञ आश्रम आधिकारिक वेबसाइट — सेवा बुकिंग, दान और सम्पर्क',
    status: 'running',
  },
  {
    id: 'heavy-worker',
    name: 'Heavy Compute Worker (Python)',
    category: 'worker',
    port: 8000,
    protocol: 'HTTP',
    subdomain: 'Internal loopback (/worker/*)',
    internalHost: '127.0.0.1:8000',
    directory: 'backend/services/heavy-worker',
    runtime: 'Python 3.11',
    pm2ProcessName: 'nasven-heavy-worker',
    description: 'Swiss Ephemeris precision calculations, high-volume PDF generation, and OCR pipelines',
    status: 'running',
  },
  {
    id: 'livekit-media',
    name: 'LiveKit Sovereign WebRTC',
    category: 'media',
    port: 7880,
    protocol: 'WS',
    subdomain: 'livekit.nasven.com',
    internalHost: '127.0.0.1:7880',
    directory: 'infrastructure/livekit',
    runtime: 'Go/Binary',
    pm2ProcessName: 'systemd:livekit-server',
    description: 'Self-hosted ultra-low latency WebRTC audio/video mesh and conference room server',
    status: 'running',
  },
  {
    id: 'coturn-relay',
    name: 'Coturn STUN / TURN Relay',
    category: 'media',
    port: 3478,
    protocol: 'UDP',
    subdomain: 'turn.nasven.com',
    internalHost: '127.0.0.1:3478',
    directory: 'infrastructure/coturn',
    runtime: 'Go/Binary',
    pm2ProcessName: 'systemd:coturn',
    description: 'NAT traversal media relay for peer-to-peer WebRTC fallback over symmetric firewalls',
    status: 'running',
  },
  {
    id: 'postgresql-engine',
    name: 'In-Built Local PostgreSQL',
    category: 'database',
    port: 5432,
    protocol: 'TCP',
    subdomain: 'Protected Internal (127.0.0.1)',
    internalHost: '127.0.0.1:5432',
    directory: 'backend/shared/database',
    runtime: 'PostgreSQL 16',
    pm2ProcessName: 'systemd:postgresql',
    description: '100% Zero-Env local database engine with composite org_id B-Tree indexing',
    status: 'running',
  },
  {
    id: 'wireguard-mesh',
    name: 'WireGuard Sovereign Mesh',
    category: 'media',
    port: 51820,
    protocol: 'UDP',
    subdomain: '10.100.0.x VPN Mesh',
    internalHost: '10.100.0.1:51820',
    directory: 'infrastructure/mesh-network',
    runtime: 'Go/Binary',
    pm2ProcessName: 'systemd:wg-quick@wg0',
    description: 'Private encrypted inter-VPS and administrator mesh network for zero-trust access',
    status: 'running',
  },
];
