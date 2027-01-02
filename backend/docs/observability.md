# Observability & Metrics Specification

**Module:** Core API (platform-wide, not tenant scoped)
**Brand:** NASVEN
**Parent Company:** NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED
**Endpoints:** `GET /metrics` (Prometheus exposition), `GET /health` (readiness, DB-backed), `GET /live` (liveness, process-only — no DB query)
**Code:** `backend/services/core-api/src/core/observability/`, `backend/services/core-api/src/middlewares/observability.middleware.ts`  
**Status (`Rule 06 §4.5`, 2026-12-26):** `IMPLEMENTED` — middleware and endpoints exist with tests in `backend/tests/test-observability-and-webhook-retry.ts`.

---

## 1. Design Principles

1. **Zero third-party agent.** Metrics live in an in-process registry (`metrics.registry.ts`) and are rendered in the Prometheus text format (version 0.0.4). No `prom-client`, no SaaS APM — the platform stays sovereign.
2. **One middleware, three jobs.** `observabilityMiddleware` assigns a correlation id, records metrics and writes one structured log line per request. It is registered globally in `index.ts` right after CORS.
3. **Bounded label cardinality.** Because Hono v5 removed `c.req.routePath`, `resolveRouteLabel` derives the `route` label from `c.req.path` by collapsing ID-like segments (UUID, 3+ digits, `rec_*`, 24+ hex chars) to `:id` (e.g., `/api/v1/yagya/sankalp/:id`) and capping distinct labels at `1000` (excess labels become `overflow`).
4. **Internal telemetry is never public.** `/metrics` answers only on the loopback interface or with a bearer token (Section 4).

---

## 2. Metrics Exposed

| Metric | Type | Labels | Meaning |
| :-- | :-- | :-- | :-- |
| `nasven_http_requests_total` | counter | `method`, `route`, `status` | Total requests handled, by outcome |
| `nasven_http_request_duration_ms` | histogram | `method`, `route` | Latency buckets: 5, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000 ms |
| `nasven_http_requests_in_flight` | gauge | `state` | Requests currently being processed |
| `nasven_db_pool_connections` | gauge | `state` (`total`, `idle`, `waiting`) | PostgreSQL pool state |
| `nasven_db_mock_active` | gauge | — | `1` when the in-memory dev mock store is serving queries |
| `nasven_process_uptime_seconds` | gauge | — | Core API process uptime |
| `nasven_process_memory_bytes` | gauge | `type` (`rss`, `heap_used`) | Process memory |
| `nasven_webhook_attempts_total` | counter | `outcome` (`success`, `retryable_failure`, `permanent_failure`) | Webhook delivery attempts |
| `nasven_webhook_deliveries_total` | counter | `outcome` (`success`, `failed`) | Webhook deliveries by final result |
| `nasven_scheduler_auth_total` | counter | `outcome` (`ok`, `secret_missing`, `secret_denied`, `oidc_missing`, `oidc_malformed`, `oidc_denied`, `oidc_jwks_unavailable`, `oidc_budget_spent`, `auth_mode_denied`, `too_large`) | Cloud Scheduler endpoint auth results (outbox-tick, jobs reconcile) |
| `nasven_scheduler_auth_mode` | gauge | `mode` (`secret`, `oidc`, `denied`) | Scheduler auth mode in effect at startup (1 for the active mode) |

`/metrics` itself is excluded from request metrics to keep the series clean.

---

## 3. Correlation IDs & Structured Logs

* Every response carries `X-Request-Id`. An inbound `x-request-id` (max 128 chars) is reused, otherwise a UUID is generated.
* The 500 handler returns `error.requestId`, so a support ticket can be traced to the exact log line.
* One JSON line per request, emitted through `core/observability/logger.ts`:

```json
{"ts":"2026-11-09T16:13:46.604Z","level":"info","event":"http_request","service":"nasven-core-api","request_id":"afddd6b9-...","method":"GET","path":"/api/v1/yagya/services","route":"/api/v1/yagya/services","status":200,"duration_ms":7,"org_id":"...","user_id":"..."}
```

`level` is `info` for 2xx/3xx, `warn` for 4xx and `error` for 5xx.

Useful commands:

```bash
# All 5xx lines in recent logs (Docker Compose production stack; --no-log-prefix strips container prefix for jq)
docker compose logs --no-log-prefix --tail=5000 api | jq -Rc 'fromjson? | select(.level=="error")'

# Trace one request end to end
docker compose logs --no-log-prefix --tail=5000 api | jq -Rc 'fromjson? | select(.request_id=="afddd6b9-...")'
```

---

## 4. Access Control

`/metrics` is internal telemetry and answers only when **one** of these is true:

1. The request arrives on the loopback interface **and** carries no reverse-proxy header (`x-forwarded-for`, `x-real-ip`, `cf-connecting-ip`, `x-forwarded-host`). Prometheus on the same VPS scrapes `http://127.0.0.1:3000/metrics` directly, so this is the normal path.
2. The caller sends `Authorization: Bearer $METRICS_TOKEN`.

Every other request — including all public traffic that Caddy proxies — receives `403 METRICS_FORBIDDEN`. Never add `/metrics` to the Caddy public routes.

### 4.1 Health probing: `/live` vs `/health`

- `GET /live` — **liveness only.** Returns process status/uptime with **no database query**. Safe to poll frequently (e.g. every 60s) from the external uptime monitor on the GCP helper VPS (`infrastructure/monitoring/uptime-kuma/`). It never wakes Neon compute.
- `GET /health` — **readiness.** Runs `db.checkHealth()` and reports database status. Poll it **infrequently** (every 10–30 min): every hit wakes Neon compute, and a hit every minute would keep the compute active 24/7 and defeat scale-to-zero.
- Never point an external monitor at `/metrics` (loopback/token-only by design, Rule 15 §4).

---

## 5. Prometheus Scrape Configuration

`infrastructure/monitoring/prometheus.yml` scrapes the loopback endpoint every 15 seconds; `infrastructure/monitoring/alerts.yml` ships the starter alert rules (5xx rate, p95 latency, DB pool saturation, instance down, metrics staleness).

Deploy on the VPS:

```bash
sudo mkdir -p /etc/nasven/monitoring
sudo cp infrastructure/monitoring/prometheus.yml /etc/nasven/monitoring/
sudo cp infrastructure/monitoring/alerts.yml /etc/nasven/monitoring/
# Prometheus runs on 127.0.0.1:9090 — it must never be exposed publicly.
```

Grafana is optional and reads the same Prometheus. Recommended panels: request rate by status, p95 latency by route, pool `waiting` count, webhook attempt outcomes, process memory.

---

## 6. Verification

```bash
# Local: no proxy headers, loopback caller => 200
curl -s http://127.0.0.1:3000/metrics | head -20

# Without a token and through a proxy header => 403
curl -s -H 'x-forwarded-for: 1.2.3.4' http://127.0.0.1:3000/metrics

# With a token
curl -s -H "Authorization: Bearer $METRICS_TOKEN" http://127.0.0.1:3000/metrics

# Full suite (no database required — uses the in-memory mock store)
npx tsx backend/tests/test-observability-and-webhook-retry.ts
```

---

## 7. Known Gaps (next iterations)

1. **Queue depth metrics** arrive with the Postgres job queue (retry sweeper, dead-letter counts).
2. **Error aggregation** is still log-based; a `core_error_logs` table + admin view is the planned next step.
3. **Business metrics** (MRR, active orgs, enrollments) are intentionally not in this registry — they belong to `/api/v1/system` dashboards, not to the process registry.
