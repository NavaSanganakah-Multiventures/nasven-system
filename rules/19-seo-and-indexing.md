# Rule 19 — SEO & Indexing (सार्वजनिक साइट का खोज-अनुशासन)

**Scope.** Every page that is meant to appear in a search engine or an answer
engine. Today that is `frontend/apps/navasanganakah-site` only. The tool apps
(`frontend/apps/astrology` and the rest) sit behind login and are never indexed
(§3.4).

**Why this file exists.** Rule 05 §4 says how an app is deployed; Rule 06 says how
code is written. Neither says what a public page may contain, which URL may be
indexed, or how the two business tracks stay apart. Search traffic is a product
surface, so it gets its own rule file (Rule 00 §2.1).

---

## 1. One source of numbers

1. Every value on a public page comes from the computation engine in
   `backend/services/core-api/src/modules/astrology/`, computed at render or
   build time. No hard-coded tithi, no example value left in production, no
   "sample data".
2. If the data call fails, the page does not render with placeholders. It fails
   loudly (Rule 00 §4.3). No `|| true`, no fallback constant.
3. The public site reaches the engine over HTTPS only. It never imports backend
   service code (Rule 06 §3.1).

## 2. Two traffic tracks, never mixed

| Track | Namespace | Audience | Conversion event |
|---|---|---|---|
| B2C | `/{lang}/...` (`hi` primary, `en` secondary) | reader of panchang, rashifal, muhurat | `kundli_generated` |
| B2B | `/developers/...` | developer buying API access | `api_key_created` |

1. Separate headers, navigation, footers and colour accent per track, so a
   visitor always knows which world they are in.
2. Separate sitemaps — `sitemap-b2c.xml` and `sitemap-b2b.xml` — both children of
   `/sitemap.xml`, each split at 20,000 URLs.
3. Separate internal-link pools. Exactly one cross-link each way.
4. A B2C page carries no API pricing table. A B2B page carries no rashifal widget.
5. One GA4 property is allowed, with a mandatory `track` parameter (`b2c` / `b2b`)
   on every event, plus the two conversion events above.

## 3. Index budget (what may be indexed)

1. **Minimum substance:** one computed value that appears on no other page, plus
   at least 250 words of genuinely useful prose. Below that, the page is `noindex`.
2. **Date window:** past 30 days plus the next 365 days. Outside it, `noindex` or a
   redirect to the nearest festival page.
3. **City pages:** only where real local data exists (sunrise/sunset, local
   temples). A page whose only difference is a swapped city name is a doorway
   page and must not be published.
4. **Never indexed:** internal search results, filter combinations, empty results,
   paginated duplicates, staging URLs, user dashboards, API keys, and every page
   of the tool apps.
5. **Batch size:** 50 pages, wait 14 days, check indexation in Search Console,
   then 500. Never 10,000 on day one.

## 4. Rendering and freshness

1. The public site renders dynamically with ISR (Rule 05 §4.3). Static export is
   not allowed for this app.
2. A dated page is immutable once computed and may be cached indefinitely.
   Today's page uses a short revalidate window (5 minutes) and must never be
   served stale.
3. The crawler receives full server HTML. Client hydration may enhance, never
   replace, the served content.
4. Core Web Vitals targets on 4G mobile: LCP < 2.0s, CLS < 0.05, INP < 200ms.

## 5. Head tags, every page

1. Unique `<title>` ≤ 60 characters and `<meta name="description">` ≤ 155,
   generated from real data.
2. A self-referencing absolute `<link rel="canonical">`.
3. `hreflang` for `hi`, `en` and `x-default`.
4. Open Graph and Twitter card, with a generated image per page type.

## 6. Structured data

| Page | Schema |
|---|---|
| Panchang, muhurat, festival | `Article` + `FAQPage` (3–5 questions actually answered on the page) |
| Festival with dates | `Event` |
| Yoga, nakshatra, grah | `Article` with `author` → a real `Person` |
| Kundli tool | `WebApplication` + `SoftwareApplication` |
| API docs | `TechArticle` + `SoftwareApplication` |
| Pricing | `Product` + `Offer` |

1. One `Article` per page. `FAQPage` only where the answer is on the page.
2. `Review` and `AggregateRating` only for real, verifiable reviews. None exist
   today, so none are published.

## 7. Answer engines (AEO)

1. **Answer first:** the first 40–60 words answer the query in one sentence, with
   the computed value.
2. Questions as `<h2>`, the answer directly below.
3. A method page (`/{lang}/paddhati`) states ayanamsa (Lahiri), geocentric
   positions, house system and sources. This is the trust signal both search and
   answer engines read.
4. `llms.txt` at the root, listing the canonical entry points.
5. Tables in clean HTML — answer engines lift tables.

## 8. Forbidden, without exception

1. A fabricated author, credential, review or testimonial.
2. Accuracy or outcome guarantees ("100% accurate", "guaranteed", "sure
   prediction"). State the method instead: computed from ephemerides, Lahiri
   ayanamsa, geocentric.
3. Content that diagnoses illness, gives legal advice or recommends investments.
4. Cloaking, hidden text, or different content served to crawlers.
5. Birth details in URLs, analytics parameters or logs (Rule 02).
6. Any change to `robots.txt`, canonical logic or URL structure without written
   approval and a rollback line in the PR.

## 9. Gates

```bash
npm --prefix frontend/apps/navasanganakah-site run build
npx tsc --noEmit
npm run lint
npm run ci:check-limits
```

1. A new page type passes the Rich Results Test on three sample URLs before it is
   scaled past 50 pages.
2. The PR body reports the sitemap URL count and lists every `noindex` pattern.
3. The Director reviews each page template once before it is published at scale.
   Legal and compliance copy (privacy, terms, birth-data consent) is drafted by
   us and finalised by a professional.

## 10. Status labels

A page type carries IMPLEMENTED / PARTIAL / PLANNED in the PR body like any other
change (Rule 14 §11). "Live and indexed" is claimed only with a Search Console
export or screenshot attached to the PR.
