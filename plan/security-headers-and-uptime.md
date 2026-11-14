# Security headers and uptime measurement — plan

Date: 14-11-2026 · Owner: Director · Status: **PARTIAL** (headers land with this PR; measurement is still PLANNED)

## 1. Correction: where the sites actually run

An earlier version of this document, and the Ranneeti report, said the public
site is deployed on Cloudflare. That is wrong.

- `www.nasven.com` → Caddy → `reverse_proxy 127.0.0.1:3001` → PM2 process
  `nasven-site` running `server.js` (static export from `out/`).
- `www.navasanganakah.com` → Caddy → `127.0.0.1:3002`.
- Everything else (api, admin, books, crm, lms, astrology, marketplace,
  yagyaashram) → Caddy → PM2 on the same VPS.

Cloudflare is **not** the host. What Cloudflare is used for, as far as the repo
shows: DNS and the Origin CA certificates that Caddy loads, and the R2 bucket
used for off-site backups. The `wrangler.jsonc` + `worker/` path in
`nasven-site` is unused and is removed in a separate PR.

## 2. Headers — what is true today

| Layer | Headers |
|---|---|
| Caddy, every panel-managed domain | HSTS (preload), nosniff, X-Frame-Options, Referrer-Policy, `-Server` |
| Caddy after this PR | + Permissions-Policy, + CSP (Report-Only) |
| `navasanganakah-site` (`next.config.ts`) | its own four + HSTS + CSP (Report-Only), as defence in depth |
| `nasven-site` | none of its own — Caddy is the only layer, which is correct for a static export |

The Caddyfile is **auto-generated** from the `hosting_domains` table by
`hosting.caddy.service.ts`. That is why this PR changes the generator and not
the generated file: editing the Caddyfile by hand is overwritten on the next
panel apply.

CSP is **Report-Only** on purpose. It cannot break a page while violations are
collected. Flip to enforcing only after a clean week.

Review responses (Kilo review on PR #161):

- `connect-src` narrowed from a blanket `https:` to `'self'` plus our own
  `*.nasven.com` / `*.navasanganakah.com` API hosts.
- HSTS removed from `next.config.ts`: Caddy already sends it with
  `includeSubDomains; preload`, so the app copy was drift waiting to happen.
  Every subdomain is HTTPS — Caddy redirects port 80 — so the Caddy directive
  is safe.
- `'unsafe-inline'` for script/style stays for now. Next.js inline hydration
  bootstrap needs it; a nonce-based CSP is a separate change, not a header edit.
- `img-src ... https:` stays **only** in the generic Caddy snippet, because the
  panel serves unrelated domains whose pages may load remote images. Per-app
  policies narrow it (see `navasanganakah-site/next.config.ts`).

## 3. Uptime measurement — what is still missing

- A probe that hits `/api/health` on every public service at a fixed interval and
  stores the result. `navasanganakah-site` already exposes `/api/health`; the
  other apps do not.
- A public status page that reads that history. Nothing exists today.
- Rule 11: two real restore tests a year, on the record. Paper DR is not DR.

Until those exist, the honest public statement is the one now on the homepage:
**uptime not measured, status page planned**.

## 4. Order of work

1. This PR — headers, in the Caddy generator.
2. `/api/health` on the remaining public apps.
3. Probe + history table + public status page.
4. Only then: replace the UPTIME `ROADMAP` label with a measured figure and its date.

## 5. Out of scope, deliberately

Caddy on the live server, DNS, certificates and Cloudflare zone settings stay in
the hosting panel (Rule 03 §3). This document records what should change there;
it does not change it.
