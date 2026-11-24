# SEO Implementation Plan — public astrology surface

**Status: PARTIAL.** Plan only, except the public panchang read path (migration
`0051`, `modules/seo/`) shipped in this PR. **Governing rule:**
`rules/19-seo-and-indexing.md` (open PR #45); where this plan and Rule 19
disagree, Rule 19 wins (Rule 00 §2.1).

---

## 1. One amendment needed before Sprint 2

Rule 19 §Scope names `frontend/apps/navasanganakah-site` as the only indexable
surface and says the astrology app "sits behind login and is never indexed".

That is no longer the product. The consumer surface is the astrology app
(`astrology.nasven.com`); the corporate site is not where "aaj ka panchang" belongs.

**Decision:** amend §Scope so the astrology app is the B2C indexable surface;
`/tools/*`, `/dashboard`, `/login`, `/register` stay `noindex` forever. Without
this amendment, Sprint 2 must not start.

## 2. The blocker removed first

Every calculation sits behind `astrologyAuthMiddleware`, which meters usage and
auto-provisions a free key. Thousands of dated pages through it would burn quota
in an hour and add ephemeris cost to every view.

Fixed by computing once into `seo_panchang_cache` and reading it through an
unmetered public route — **done here for panchang**; muhurat and rashifal need the
same before their pages ship.

## 3. URL map (Rule 19 §2 — two tracks, never mixed)

**B2C `/{lang}/...`** — `panchang/{date}`, `panchang/{city}/{date}`,
`rashifal/{rashi}/{aaj|saptah|maas}`, `nakshatra/{name}`, `muhurat/{event}/{year}`,
`tyohar/{festival}/{year}`, `yoga/{name}`, `grah/{name}`, `paddhati`, `lekhak`.

**B2B `/developers/...`** — landing, `docs`, `docs/{endpoint}`, `docs/quickstart`,
`pricing`, `status`, `changelog`, `use-cases/{slug}`. Endpoint slugs come from
`astrology.routes.ts`.

`/tools/*`, `/dashboard`, `/login`, `/register` stay `noindex`.

## 4. Sprints

**Sprint 1 — foundation (to 31 Dec 2026)**
- [x] `seo_panchang_cache` + public `GET /api/v1/astrology/public/panchang/:date`
- [ ] `app/sitemap.ts`, `app/robots.ts`, `sitemap-b2c.xml` / `sitemap-b2b.xml`
- [ ] `metadataBase`, per-locale `<html lang>`, hreflang `hi`/`en`/`x-default`
- [ ] `lib/seo/`: `metadata.ts`, `jsonld.ts`, `slugs.ts`, `og-image.tsx`
- [ ] 50 pages: today's panchang, 12 rashifal, 10 festivals, 5 yogas, paddhati, lekhak, kundli

*Done when:* 50 URLs return 200, are in the sitemap, pass the Rich Results Test,
mobile LCP < 2.0s.

**Sprint 2 — programmatic scale (Jan–Mar 2027)**
- [ ] 365-day panchang calendar from the cache table
- [ ] 2027 muhurat pages + `seo_muhurat_cache`; 27 nakshatra, 9 grah, 12 gochar
- [ ] City pages only where local data is real (§3.3)

*Done when:* 500+ pages indexed, "Crawled – not indexed" under 5%.

**Sprint 3 — B2B authority (Apr–Jul 2027)**
- [ ] `/developers` docs per endpoint, quickstart in 3 languages
- [ ] Target "kundli api", "panchang api", "astrology api india"
- [ ] `llms.txt`, method page, author page

*Done when:* every endpoint has a page, snippets run as written, 3 paying API
customers onboarded through the docs.

**Sprint 4 — reach (Aug 2027+):** backlinks from real directories, temple/ashram
sites and developer communities; a fixed publishing cadence.

## 5. Rules that are easy to break

1. One computed value that exists nowhere else + 250 words, or `noindex` (§3.1).
2. Date window −30 / +365 days; the public route returns 404 outside it.
3. Batch size 50 → 14 days → Search Console → 500. Never 10,000 at once.
4. No accuracy claims: "computed from ephemerides, Lahiri ayanamsa, geocentric".
5. Birth data never in URLs, analytics or logs.
6. `html lang="hi"` is hard-coded today; English pages need a per-locale `lang`.
