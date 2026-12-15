# Website Startup-Readiness Plan — nasven.com + navasanganakah.com

**Date:** 2026-12-13 · **Status:** PLAN (implementation after owner approval)
**Goal:** Both public websites AWS-Activate-ready and investor-credible, then apply for credits.
**Method:** 2 site audits (read-only, file:line evidence) + live checks + official AWS/Startup-India pages.

## 0. AWS Activate — target & Org ID route

Eligibility (official): pre-Series B · founded <10 years · AWS account on Paid plan · **fully-functioning company website**.
Company facts: OPC incorporated 2026 (CIN `U62011MP2026OPC087708`), self-funded/pre-seed, DPIIT `DIPP291795` (per site content — verify on dashboard).

| Tier | Credits | Org ID? | Fit |
|---|---|---|---|
| **Activate Founders** (self-funded) | $1,000 start, select up to $5,000 | No | Fallback / immediate |
| **Activate Portfolio via Startup India (DPIIT)** | **$5,000** (official Startup India AWS page) | **Yes — Startup India deta hai** | **Target tier** |
| Portfolio via accelerator/VC | up to $200,000 (stage-based packages) | Provider ka Org ID | Later, if an accelerator/VC joins |

**Org ID process (Startup India route):**
1. Verify DPIIT recognition is active (Startup India dashboard profile / certificate `DIPP291795`). If expired/not applied → apply first (free, online).
2. Log in at startupindia.gov.in → **Other Services → Claim AWS Credits** → Org ID लें (case-sensitive code).
3. If the portal option is not visible: email **resourcepartners@investindia.org.in** / **startup.support@investindia.org.in** (official page contacts) requesting the AWS Activate Org ID for your DPIIT startup. (AWS Support also directs DPIIT startups to request it from Startup India.)
4. Apply at aws.amazon.com/startups/credits → **Portfolio** tier → Provider = Startup India → Org ID → link AWS account verified with **domain email** (`info@…`). Decision in ~5–10 business days; credits apply automatically, expiry 1–2 years (calendar it).

Apply only after Phase A below (website must be fully functioning; legal pages must not show drafts).

## 1. Current state (verified live)

- Both domains HTTP 200, robots.txt + sitemap.xml live, security headers live (CSP Report-Only after PR #523 deploy).
- nasven-site: polished single-page brand site; Rule-20 footer disclaimer verbatim ✓; contact form truly wired to API ✓. **But legal docs are modal-only with visible `[CONFIRM: …]` placeholders + "Draft v0" banner, Refund unreachable, no Cookie Policy, no founder/about/pricing/products.**
- navasanganakah-site: strong corporate/legal foundation (CIN/DPIIT/office consistent, bilingual legal docs en+hi, SEO strong). **But homepage footer lacks the mandatory disclaimer + email, `RESEARCH_OUTPUT_NOTICE` absent everywhere, contact + AI-demo forms call non-existent `/api/*` routes (404 in prod), "donations" tagline violates Rule 20, Hindi homepage has many hardcoded English strings.**

---

## Phase A — Legal & trust must-fix (before applying)

### A1. nasven-site
1. **Finalize legal content** — replace every `[CONFIRM: …]` (effective dates, jurisdiction, liability cap, tax-retention period, under-18 clause, processor list, grievance window, notices email/phone, auditor calendar) and remove the "Draft v0" banner (`components/legalContent.ts`, `components/LegalModal.tsx`). *Owner decisions D1–D4 below.*
2. **Real legal routes** — `/privacy`, `/terms`, `/refund`, `/cookies`, `/grievance` (or `/legal/…`) as indexable pages reusing the same content component; footer `<a href>` links. Add **Refund & Cancellation** to footer (document exists, currently unreachable).
3. **Cookie/Storage Policy page** — disclose OIDC token storage (localStorage/sessionStorage keys in `lib/oidc.ts`).
4. **Dead links**: `#governance` navbar anchor (no such section — add section or remove link), logo `href="#"` → `/`, offline-privacy page "general Privacy Policy" link → real privacy route.
5. **Footer completeness (Rule 20 §3.1)**: registered-office address visible in footer/contact; phone number added in one canonical place (currently only inside a `[CONFIRM]`).
6. **Contact form**: fix category default mismatch (`ContactSection.tsx:25` vs options `:202-206`), real Organization field, privacy-consent note + link under form.

### A2. navasanganakah-site
1. **Homepage footer**: add verbatim `GLOBAL_FOOTER_DISCLAIMER` + `info@navasanganakah.com` (Rule 20 §3.1) — `app/[lang]/page-client.tsx` footer.
2. **`RESEARCH_OUTPUT_NOTICE`** under AI demo output (and any future output cards).
3. **Remove "donations/दान" tagline** (`dictionaries/en.json:154`, `hi.json:154`) — Rule 20 OPC framing. Replace with the approved yagya-seva/digital phrasing already used elsewhere.
4. **Fix dead forms** — contact form: point to the real public inquiry API (`https://api.nasven.com/api/v1/public/inquiry`, same pattern as nasven-site) with validation; AI demo: either wire to a real endpoint or remove the section (decision D5). Update stale README/MODULE_GUIDE route docs.
5. **Grievance Officer named section** (name + email + phone + hours; 48h/15-day timelines already in text) linked from footer.
6. **Cookie disclosure site-specific**: `preferred-lang` cookie (1-year) + localStorage keys named in Privacy §6 or a dedicated Cookie Policy page; add **DPDP Act 2023** reference; trim account/order scope language that doesn't apply to this site.
7. **Physical-media hedge clauses** in `shipping.ts`/`refund.ts` — remove or make explicitly conditional on a future MoA amendment (Rule 20 digital-only).

## Phase B — Startup credibility content

### B1. nasven-site
1. **About/Founder block** — render existing `ABOUT_NASVEN` copy (`lib/disclaimers.ts:25-26`, currently unused), founder/director name + short bio, **DPIIT-recognized startup** mention.
2. **Real products front & centre** — Astrology / Yagya Ashram / Vartalekh / Consult cards with descriptions + working links; retire or relabel generic Cloud/Social pillars to match Rule-20 Vedic focus. Add **Pricing** section/page (or remove the Terms reference to a non-existent pricing page).
3. **Hosting story unify** — one truthful deployment narrative (Cloudflare Workers frontends + own VPS backend) across Hero stats, ArchitectureSection, README, MODULE_GUIDE; decide `server.js`/`serve` script fate.
4. **AWS narrative (honest, no fake partnership claim)** — one line in Architecture/Infrastructure: production runs on own Linux VPS + Cloudflare edge; AWS Credits will fund [Lightsail scaling / Bedrock experiments] — reviewer context for "why credits".

### B2. navasanganakah-site
1. **About section** — fix dead `#about` anchor; add vision/mission + founder bio block (reuse contact-card facts).
2. **Reconcile product count** — stat "4" vs 2 cards vs schema "Vedic OS": make one consistent public product list on both sites (same names/links).
3. **Resolve misleading CTAs** — "Get the SDK" → real link or honest label; hero products CTA → `#products`.
4. **Substantiate or remove** — US phone in JSON-LD/dictionaries, "worldwide" delivery claim without footprint, `.ns` compiler claims without repo/docs link (link or soften).

## Phase C — Polish / SEO / hygiene

1. OG 1200×630 images both sites (nasven-site currently none → `summary_large_image` renders blank); home canonical (nasven-site); Organization JSON-LD (nasven-site); sitemap `lastModified` from doc dates (navasanganakah); legal-page OG completeness; custom `not-found.tsx` both sites; `/auth/callback` noindex (nasven-site).
2. navasanganakah: dictionaries-ify hardcoded homepage strings (Hindi parity), root `/` locale redirect respect `preferred-lang` cookie/Accept-Language, LanguageSwitcher on legal pages, form accessibility (`<form>`, labels, honeypot + existing rate-limit lib wired).
3. nasven-site: modal a11y (`role=dialog`, Escape, focus), dead code (`hooks/use-mobile.ts`, `lib/utils.ts` cn, `metadata.json`, NavLink type), unused imports, `eslint.ignoreDuringBuilds` off after cleanup.
4. Claims discipline pass both sites (ClaimLabel bypasses flagged in audit: "zero-knowledge guarantees", "guaranteeing tamper-proof", "Distributed Relational Edge Database" title vs single-node metric, governance modal investment line pending counsel rewrite).
5. CSP: keep Report-Only until violations reviewed (already live on both sites), then enforce per app.

## Owner decisions needed (D1–D6)

- **D1 Jurisdiction** for Terms (proposal: courts of Madhya Pradesh — confirm).
- **D2 Liability cap** amount/phrasing for Terms (proposal: limited to fees paid — confirm).
- **D3 Effective dates + retention periods + grievance window** for Privacy/Refund (proposals in doc drafts; confirm).
- **D4 Grievance Officer display name** (proposal: Director's name as published in README) + public phone number to display (or email-only).
- **D5 navasanganakah AI demo**: wire to a real endpoint, replace with link to live astrology tools, or remove section? (Recommend: replace with product CTA — no public unauthenticated AI endpoint.)
- **D6 Registered-office canonical wording**: two variants exist (Rule 20 file vs nasven-site legalContent) — confirm the MCA-registered one; also confirm DPIIT certificate `DIPP291795` is current (drives Org ID route).

## AWS application checklist (after Phase A)

1. Builder ID with **domain email** (`info@navasanganakah.com`); Activate profile completed with same domain.
2. DPIIT Org ID in hand (Section 0 process).
3. Apply **Portfolio** tier: provider Startup India + Org ID; funding stage pre-seed/self-funded; product/traction text from the polished sites (honest numbers only).
4. Link the existing AWS (Lightsail) account to the Builder ID; verify in console ("Accounts linked successfully").
5. Submit; track at startups.aws.com/credits/status (~5–10 business days); on approval calendar the expiry date (1–2 years) and monitor Billing → Credits.
6. Fallback if DPIIT route stalls: Founders tier ($1,000) needs no Org ID; can later apply for the Portfolio difference.

## Verification per phase

- Per-site PRs with preview deployments (existing preview workflow) + Rule-20 grep (disclaimer verbatim, no donation/physical language, no `[CONFIRM`/`Draft v0` strings on public pages).
- Live checks: `curl` titles/headers/sitemap, legal routes 200, forms submit successfully (test inquiry visible in admin), Lighthouse basics.
- No fabricated claims: testimonials/awards/partner logos only if real.
