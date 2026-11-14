# Security headers and uptime measurement — plan

Date: 14-11-2026 · Owner: Director · Status: **PARTIAL** (headers land with this PR; measurement is still PLANNED)

## 1. Why this exists

Ranneeti report §4 and §5.9. The homepage used to carry `99.999% SLA`, `7ms` and
`310+ edges`. None of it was measured. Two rules follow:

1. No availability, latency or throughput number goes on a public page unless a
   measurement produced it, and the page says when it was measured.
2. A number that is a target is labelled ROADMAP, not stated as fact.

## 2. Security headers — what is true today

| App | Deployment | Headers before | Headers after this PR |
|---|---|---|---|
| `navasanganakah-site` | Node server on the VPS (`output: standalone`) | nosniff, X-Frame-Options, Referrer-Policy, Permissions-Policy | + HSTS, + CSP (Report-Only) |
| `nasven-site` | Static export on Cloudflare (`output: export`) | none | `public/_headers`: nosniff, X-Frame-Options, Referrer-Policy, Permissions-Policy, HSTS, CSP (Report-Only), immutable asset caching |
| `lms`, `crm`, `books`, `desk`, `admin`, `portal`, `marketplace`, `astrology`, `yagya-ashram` | VPS behind Caddy | unknown — not verified | **not in this PR** |

CSP is **Report-Only** on purpose. It cannot break a page while violations are
collected. Flip to enforcing only after a clean report for a full week.

## 3. Uptime measurement — what is still missing

- A probe that hits `/api/health` on every public service at a fixed interval and
  stores the result. `navasanganakah-site` already exposes `/api/health`; the
  other apps do not.
- A public status page that reads that history. Nothing exists today.
- Rule 11: two real restore tests a year, on the record. Paper DR is not DR.

Until those three exist, the honest public statement is the one now on the
homepage: **uptime not measured, status page planned**.

## 4. Order of work

1. This PR — headers. (done when merged)
2. `/api/health` on the remaining public apps.
3. Probe + history table + public status page.
4. Only then: replace the UPTIME `ROADMAP` label with a measured figure and its
   date.

## 5. Out of scope, deliberately

Caddy, DNS, certificates and Cloudflare zone settings stay in the hosting panel
(Rule 03 §3). This document records what should change there; it does not change it.
