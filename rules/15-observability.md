# Rule 15 — Observability (देखने-समझने का अनुशासन)

> **मूल नियम:** जो चीज़ नापी नहीं जाती, वह टूटने पर पता नहीं चलती। लेकिन
> observability भी sovereign है — कोई SaaS APM नहीं, कोई दूसरा stack नहीं।

## 1. एक ही Stack (दोहराव निषेध)

1. Metrics, logs और correlation ids **एक ही जगह** से आते हैं:
   `core/observability/` (`metrics.registry.ts`, `metrics.handler.ts`, `logger.ts`)
   और `middlewares/observability.middleware.ts`.
2. `prom-client`, Datadog, New Relic, Sentry SaaS, किसी भी बाहरी APM agent का
   उपयोग forbidden — यह Rule 00 (zero lock-in) का उल्लंघन है.
3. Metrics के लिए Redis या अलग broker नहीं जोड़ना। In-process registry + Prometheus
   scrape ही पर्याप्त है.
4. नई observability ज़रूरत हो तो मौजूदा registry/logger में जोड़ें, नया stack नहीं.

## 2. Metric Naming (नाम का कानून)

1. हर metric `nasven_` prefix से शुरू हो — `nasven_http_requests_total`,
   `nasven_webhook_attempts_total`, `nasven_event_outbox_drained_total`.
2. नाम में unit स्पष्ट हो: `_ms` (milliseconds), `_bytes`, `_paise` (पैसा),
   `_seconds`. मिली-जुली unit forbidden.
3. Counter का नाम `_total` पर खत्म हो; gauge के लिए वर्तमान मान; histogram का नाम
   `_ms`/`_bytes` के साथ.

## 3. Label Cardinality (सबसे आम गलती)

1. Label में **कभी** raw URL, user id, org id, invoice number, phone, email नहीं.
2. Route label वही Hono pattern हो (`/api/v1/astrology/consultations/:id`), असली path नहीं.
3. किसी भी नए label से पहले सोचें: इसकी unique values कितनी होंगी? 50 से ज़्यादा
   संभव हों तो label नहीं — metric बदलें.
4. PII किसी label में नहीं, किसी log field में unmasked नहीं (phone/email mask).

## 4. `/metrics` का ताला

1. `/metrics` केवल दो हालत में जवाब दे: (a) loopback से सीधा scrape, बिना
   reverse-proxy headers; (b) `Authorization: Bearer $METRICS_TOKEN`.
2. Caddy में `/metrics` कभी public route नहीं बनेगा. Public traffic को हमेशा
   `403 METRICS_FORBIDDEN`.
3. Prometheus सिर्फ `127.0.0.1:9090` पर bind हो — कभी public interface पर नहीं.
4. नया internal-only endpoint बनाएँ तो वही pattern अपनाएँ (loopback या token).

## 5. Correlation ID (हर request की डोर)

1. हर response में `X-Request-Id` — आया तो वही (≤128 chars), नहीं तो UUID.
2. 500 response में `error.requestId` अनिवार्य, ताकि शिकायत सीधे log line तक जाए.
3. Background काम (dispatcher, retries, agent runs) भी वही id आगे बढ़ाएँ.
4. Log line एक ही JSON format में: `ts`, `level`, `event`, `service`, `request_id`,
   और संदर्भ (`route`, `status`, `duration_ms`, `org_id`, `user_id`).

## 6. Alerts (जो असल में बताएँ)

1. न्यूनतम alert सेट: CoreApiDown, >1% 5xx (5 मिनट), p95 > 800ms (10 मिनट),
   DB pool waiting > 5, **mock store active in production**, webhook permanent
   failures.
2. **PLANNED** (metric पहले बनना ज़रूरी है): AI kill switch ON, AI monthly cost cap
   hit, queue depth. जब तक वो metrics registry में नहीं आते, इन्हें shipped न लिखें
   (Rule 06 §4.5 status labels).
3. हर alert का owner और runbook लिखा हो — "कौन देखेगा, क्या करेगा".
4. Alert threshold बदलना = PR + कारण (क्यों बदला, किस data के आधार पर).

## 7. नई क्षमता = नए metric

1. नई background क्षमता (queue, dispatcher, agent, retry) जोड़ने पर उसका outcome
   counter/histogram उसी PR में जोड़ें — बाद के लिए न छोड़ें.
2. किसी भी AI या async workflow (`modules/ai`, heavy report jobs; legacy `ai-staff` retiring D1–D4) में runs, latency, tokens और outcome दिखने चाहिए.

## 8. Verification (जाँच कैसे करें)

```bash
curl -s http://127.0.0.1:3000/metrics | head -20            # loopback => 200
curl -s -H 'x-forwarded-for: 1.2.3.4' http://127.0.0.1:3000/metrics  # => 403
curl -s -H "Authorization: Bearer $METRICS_TOKEN" http://127.0.0.1:3000/metrics
npx tsx backend/tests/test-observability-and-webhook-retry.ts
```

## 9. वर्तमान स्थिति (IMPLEMENTED, PR #110)

`/metrics` (registry + runtime gauges), `X-Request-Id`, JSON request logs,
`infrastructure/monitoring/{prometheus.yml,alerts.yml}`, webhook retry telemetry.
**PLANNED:** error aggregation table + admin "System Health" view, queue-depth
metrics (job queue PR), agent run traces on the dashboard.
