# Rule 26: Production Readiness — 5 Pillars Checklist

**Status:** MANDATORY for all production releases (frontend, backend, and infrastructure).  
**Complements:** `rules/22-website-security-performance-checklist.md` and `rules/25-ui-design-system.md`.

Every application and service in `nasven-system` MUST satisfy these 5 pillars before being declared production-ready:

## 1. Fast (Performance)
- **Redis Caching:** Cache hot reads and computed responses in Redis.
- **Pagination:** Paginate all list/query endpoints; never return unbounded result sets.
- **Brotli Compression:** Enable Brotli (with gzip fallback) for text/JSON/JS/CSS responses.
- **Lazy-Load Images:** Lazy-load below-the-fold images; keep LCP hero images eager.
- **Eliminate N+1 Queries:** Use joins, batching, or `WHERE id = ANY($1)` instead of per-item queries.
- **WebP / AVIF Images:** Serve optimized WebP/AVIF assets instead of heavy PNG/BMP/TIFF.
- **Debounced Search:** Debounce search inputs on the client so every keystroke does not fire an API request.

## 2. Secure (Security)
- **Server-Side API Keys:** Keep all API keys and secrets on the server/env only; never expose them in client bundles.
- **Rate Limiting:** Enforce rate limiting on public, auth, and expensive endpoints to block bots/abuse.
- **Argon2id Password Hashing:** Hash passwords with Argon2id (or strong bcrypt/PBKDF2 where legacy-required).
- **Secure Cookies:** Use `HttpOnly`, `Secure`, and `SameSite` flags on auth/session cookies.
- **SQL Injection Prevention:** Use parameterized `$1, $2, ...` queries exclusively; never interpolate user input into SQL.
- **RBAC:** Enforce Role-Based Access Control (`OWNER`, `ADMIN`, etc.) per `org_id` on every protected route.

## 3. Reliable (Reliability & Observability)
- **Auto Rollback:** Configure deployment/CI health checks to automatically roll back failed releases.
- **P95 Latency Monitoring:** Track P95/P99 latency so slow user paths are visible.
- **API Timeouts:** Set explicit timeouts on all outbound HTTP, DB, and worker calls so requests never hang indefinitely.
- **Automatic Backups:** Maintain automated, encrypted, off-site database backups with tested recovery.
- **OpenTelemetry Tracing:** Instrument requests with OpenTelemetry trace IDs across gateway, API, and workers.
- **Integration Tests:** Write integration tests covering critical end-to-end flows.
- **Structured Logs:** Emit structured JSON logs with correlation/trace IDs and zero sensitive data/PII leakage.

## 4. Pretty (UI / UX Polish)
- **Responsive Layout:** Support mobile, tablet, and desktop viewports cleanly (320px–1440px+).
- **Smooth Page Transitions:** Keep navigation and route transitions smooth without jarring flashes.
- **Skeleton Loaders:** Show skeleton loaders during async fetches instead of blank screens.
- **Empty States:** Provide clear, helpful empty states with next actions when lists are empty.
- **Optimistic UI:** Update UI optimistically for low-risk actions (likes, toggles) with rollback on error.
- **Zero Layout Shift (CLS):** Reserve explicit dimensions (`width`/`height` or aspect-ratio) for images, banners, and async blocks.

## 5. Scalable (Scale & Resilience)
- **Background Queues:** Offload heavy work (PDFs, emails, OCR, bulk exports) to async queues/workers (`HTTP 202 Accepted`).
- **Horizontal Scaling:** Design services to scale horizontally behind a load balancer.
- **Load Balancer:** Distribute traffic evenly across healthy instances.
- **Circuit Breaker:** Wrap external/downstream dependencies with circuit breakers so one failure does not cascade.
- **Idempotency Keys:** Require idempotency keys on payment and mutating financial endpoints to prevent duplicate charges.
- **Stateless Servers:** Keep API servers stateless (session/cache state in DB/Redis) so any instance can serve any request.
