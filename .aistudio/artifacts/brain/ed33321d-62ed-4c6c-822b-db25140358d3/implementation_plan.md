# Nasven Multi-Provider Hybrid AI Gateway (Strictly Pure Backend)

Production-grade, headless, zero-UI multi-provider AI Gateway for the Nasven Suite backend monorepo. Dynamically orchestrates REST inference across Zoho Catalyst AI, Google Gemini (@google/genai), and Cloudflare Workers AI with automatic failover and quota governance.

---

### User Review & Critical Decisions

> [!IMPORTANT]
> **Strictly Pure Backend Mandate (Confirmed)**:
> - This repository (`nasven-backend`) is strictly the **Central Headless API Gateway**. 
> - **Zero Frontend / UI Components**: No HTML, JSX/React UI views, or client stylesheets will be created or modified. All frontends reside in independent repositories.
> - All AI capabilities are delivered purely via standardized JSON REST API endpoints (`/api/v1/ai/*`).

- **Dynamic API Routing (Confirmed)**: The AI provider (`catalyst`, `google`, `cloudflare`, or `auto`) and priority order can be selected dynamically at runtime via request parameters or managed via central admin configuration without restarting the server.
- **Failover Strategy (Confirmed)**: When Catalyst AI reaches its free tier limit or encounters 429 rate limits, requests automatically failover to Google Gemini (`gemini-3.8-flash`) or Cloudflare Workers AI, ensuring zero downtime for business operations.
- **Data Privacy & Model Independence**: Prompt datasets and training records remain strictly stored on the self-hosted PostgreSQL database on the VPS, ensuring complete data sovereignty and zero vendor lock-in.

---

### 1. Overview & Core Concept

- **What It Does**: A headless REST API service (`/api/v1/ai/*`) providing intelligent text generation, customer support auto-drafting, lead scoring, and assistant routing. It abstracts underlying AI providers into swappable backend adapters.
- **Target Consumers**: Consumed via HTTP/JSON by external web apps, mobile apps, CRM webhooks, and asynchronous workers.
- **Key Value**:
  - Maximizes utilization of Zoho Catalyst free tier limits.
  - Guarantees zero downtime by seamlessly falling back to Google Gemini or Cloudflare Workers AI.
  - Runs natively on Linux VPS (:3000 via PM2) and remains 100% compatible with AppSail and Cloudflare Workers.

---

### 2. API Contract & Headless Interaction

- **REST Endpoints**:
  1. `POST /api/v1/ai/generate`:
     - Request: `{ "prompt": string, "provider"?: "catalyst" | "google" | "cloudflare" | "auto", "model"?: string, "maxTokens"?: number }`
     - Response: `{ "success": true, "data": { "text": string, "provider": string, "model": string, "latencyMs": number, "fallbackOccurred": boolean } }`
  2. `POST /api/v1/ai/suggest-reply`:
     - Request: `{ "ticketSubject": string, "customerMessage": string, "provider"?: string }`
     - Response: `{ "success": true, "data": { "suggestedReply": string, "confidence": number, "provider": string } }`
  3. `POST /api/v1/ai/analyze-lead`:
     - Request: `{ "notes": string, "leadText": string, "provider"?: string }`
     - Response: `{ "success": true, "data": { "leadScore": number, "qualityTier": string, "recommendedNextStep": string, "provider": string } }`
  4. `GET /api/v1/ai/config`:
     - Returns active default provider, fallback priority chain, and quota consumption stats.
  5. `PUT /api/v1/ai/config`:
     - Updates fallback priority order and daily quota thresholds dynamically in-memory and database.

---

### 3. Key Product Decisions & Trade-Offs

- **Decision 1: Isolated Adapter Pattern vs Monolithic AI Client**
  - *Chosen Approach*: Decouple all AI providers behind a unified `AiProviderAdapter` interface (`CatalystAdapter`, `GeminiAdapter`, `CloudflareAiAdapter`).
  - *Why*: Prevents third-party SDK dependencies (such as `gaxios` or proprietary SDKs) from crashing the server boot. Each provider is loaded lazily and independently.
  - *Alternatives Considered*: Direct SDK imports in controllers (previously caused server boot crashes due to missing sub-dependencies).

- **Decision 2: In-Memory Sliding Window Quota Tracker**
  - *Chosen Approach*: Maintain an atomic in-memory request counter that resets every 24 hours, asynchronously recorded to PostgreSQL.
  - *Why*: High throughput (<0.5ms overhead) without blocking inference pipelines on database writes.

- **Decision 3: Zero Frontend Code Policy**
  - *Chosen Approach*: No UI dashboards, templates, or client assets will be added. All configuration and monitoring are purely programmatic JSON APIs.

---

### 4. Technical Architecture & Data Strategy

```
┌────────────────────────────────────────────────────────────────────────┐
│                   External Client Applications                         │
│           (Web UIs, Mobile Apps, Webhooks, Cron Workers)               │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │ HTTP REST / JSON
                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│                   Nasven Core API Gateway (Hono.js)                    │
│           (Running on Ubuntu Lightsail VPS :3000 via PM2)              │
│                                                                        │
│  ┌──────────────────────────────────────────────────────────────────┐  │
│  │                     /api/v1/ai/* Router                          │  │
│  └────────────────────────────────┬─────────────────────────────────┘  │
│                                   │                                    │
│  ┌────────────────────────────────▼─────────────────────────────────┐  │
│  │                Smart AI Dispatcher & Orchestrator                │  │
│  │  - Inspects X-AI-Provider header / body provider                │  │
│  │  - Enforces Daily Quota Window (Catalyst Free Quota)             │  │
│  │  - Handles Fallback Chain (Catalyst -> Gemini -> Cloudflare)     │  │
│  └───────┬────────────────────────┬────────────────────────┬────────┘  │
│          │                        │                        │           │
│          ▼                        ▼                        ▼           │
│  ┌───────────────┐        ┌───────────────┐        ┌───────────────┐   │
│  │  Catalyst AI  │        │ Google Gemini │        │ Cloudflare AI │   │
│  │    Adapter    │        │  3.8 Adapter  │        │    Adapter    │   │
│  └───────┬───────┘        └───────┬───────┘        └───────┬───────┘   │
└──────────┼────────────────────────┼────────────────────────┼───────────┘
           │                        │                        │
           ▼                        ▼                        ▼
┌──────────────────┐     ┌──────────────────┐     ┌──────────────────┐
│ Zoho Catalyst AI │     │  Google Gemini   │     │Cloudflare Workers│
│  (India Cloud)   │     │  AI Platform     │     │    AI Edge       │
└──────────────────┘     └──────────────────┘     └──────────────────┘
```

#### Core Backend Modules to Implement:
1. `services/core-api/src/modules/ai/adapters/ai.interface.ts`: Standard contract for all AI providers.
2. `services/core-api/src/modules/ai/adapters/catalyst.adapter.ts`: Catalyst AI REST integration.
3. `services/core-api/src/modules/ai/adapters/gemini.adapter.ts`: Lazy-loaded `@google/genai` integration (`gemini-3.8-flash`).
4. `services/core-api/src/modules/ai/adapters/cloudflare.adapter.ts`: Cloudflare Workers AI REST integration.
5. `services/core-api/src/modules/ai/ai.orchestrator.ts`: Dynamic router, quota tracker, and failover engine.
6. `services/core-api/src/modules/ai/ai.controller.ts`: Refactored to delegate to orchestrator.
7. `services/core-api/src/modules/ai/ai.routes.ts`: Expose `/generate`, `/suggest-reply`, `/analyze-lead`, and `/config`.
