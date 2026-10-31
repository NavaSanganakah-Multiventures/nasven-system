# NASVEN SOVEREIGN SYSTEM — MASTER ENTERPRISE REPOSITORY

**Company:** NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED  
**Brand:** NASVEN  
**Director & Founder:** Acharya Pandit Dheerendra Tripathi ("Sir")  
**Corporate Identity Number (CIN):** U62011MP2026OPC087708 | **PAN:** AAMCN2157L | **TAN:** BPLN09084F  
**Official Email:** info@navasanganakah.com  
**Registered Office:** C/O Dheerendra Tripathi, Ward No. 02, Gindorhaat, Biaora, Rajgarh- 465677, MP, India  
**Corporate Office:** Ward no. 2, Gindorhat, Suthaliya (Dist. Rajgarh), Madhya Pradesh, 465677 India  

---

## Architecture Overview

```text
nasven-system/
├── backend/                     # Pure Central Backend API & Compute Engine
│   ├── services/core-api/       # Node.js 20 LTS + TypeScript + Hono.js Gateway (Port 3000)
│   ├── services/heavy-worker/   # Python 3.11 FastAPI Async Worker (Astrology & PDF) [PLANNED — pending]
│   ├── shared/database/         # PostgreSQL Multi-Tenant Schema & Atomic Migrations
│   ├── tests/                   # End-to-End API Integration Test Suites
│   ├── scripts/ci/              # CI Modularity & Schema Symmetry Verifiers
│   └── docs/                    # Authoritative API Specifications
│
├── frontend/                    # Turborepo + pnpm Workspace Suite
│   ├── turbo.json               # Monorepo Build Cache Orchestration
│   ├── pnpm-workspace.yaml      # Monorepo Workspace Package Linking
│   ├── packages/                # Shared Design System, SDK, and Types
│   │   ├── ui/                  # @nasven/ui (Universal Tailwind & Component Primitives)
│   │   ├── types/               # @nasven/types (Authoritative TypeScript Contracts)
│   │   └── sdk/                 # @nasven/sdk (Client-side API SDK)
│   └── apps/                    # 120+ Domain Applications
│       ├── lms/                 # Scholar Register, TC Engine, Live Classes
│       ├── crm/                 # Contacts, Leads, Deals Pipeline
│       ├── books/               # GST Invoicing, Financial Ledger
│       ├── desk/                # Support Tickets & SLA Management
│       ├── astrology/           # Kundali, Vedic Panchang, Ephemeris
│       └── admin/               # Subscriptions, Quotas, SMTP Hub
│
├── infrastructure/              # Sovereign VPS Engine, WebRTC & High-Availability Mesh
│   ├── caddy/                   # Caddyfile Reverse Proxy (Auto-SSL via Cloudflare)
│   ├── livekit/                 # Sovereign LiveKit WebRTC Engine
│   ├── coturn/                  # STUN/TURN Media Relay
│   ├── mesh-network/            # WireGuard Private Mesh (10.100.0.x)
│   ├── backups/                 # PostgreSQL Automated Dumps & Cloudflare R2 Sync
│   └── scripts/                 # VPS Hardening, Replication & Staging Scripts
│
├── plan/                        # Enterprise Roadmap & Architecture Knowledge Base
├── rules/                       # THE CONSTITUTION — supreme rules of the system
│                                 # (branching, security, infra, DB, deploy, AI)
├── .github/workflows/           # GitHub Actions Quality & Drift Pipeline
└── GEMINI.md                    # Root AI Guardrails & Governance Standard
```

---

## Getting Started

### 1. Backend Core API
```bash
npm install
npm run start:server
```
API runs on `http://127.0.0.1:3000`. Health check: `curl http://127.0.0.1:3000/health`.

### 2. Verification Suite
```bash
npm run ci:check-limits
npm run ci:verify-db
npm run test:server
```

