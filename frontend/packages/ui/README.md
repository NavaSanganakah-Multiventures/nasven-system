# @nasven/ui — NASVEN Sovereign Design System

**Company:** NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED
**Brand:** NASVEN
**Law:** `rules/25-ui-design-system.md` · Architecture: `DESIGN_ARCHITECTURE.md` ·
Token values: `frontend/DESIGN.md` §3 (this package is their canonical CSS home)

Universal reusable UI for every NASVEN app: semantic design tokens, the three
sovereign shells, and dependency-free primitives (React only — no Radix/framer
runtime forced on consumers).

## Contents

| File | Purpose |
|---|---|
| `tokens.css` | **Single source of truth** for color/spacing/radius/shadow/font tokens (light `:root` + `.dark`) |
| `ui.css` | Shell + primitive styles (`ns-*` classes), token-only, zero raw hex |
| `src/shells/SovereignPortalShell.tsx` | Shell A — marketing/portal sites (Rule 20 footer slot) |
| `src/shells/KaryaKshetraShell.tsx` | Shell B — workspace apps (collapsible sidebar, top search, org switcher, user card) |
| `src/shells/DocsPortalShell.tsx` | Shell C — 3-column docs layout |
| `src/primitives/Button.tsx` | `Button` + `buttonClassName` (accent / ghost / ghost-danger) |
| `src/primitives/Card.tsx` | Flat token card |
| `src/primitives/StatusBadge.tsx` | Text-first status badges (never color-only) |
| `src/primitives/Field.tsx` | Visible-label field + styled `Input` |
| `src/primitives/DataTable.tsx` | Sticky-header table: `aria-sort`, skeleton, empty state |

## Consume in an app

1. Link the package and import styles once, after Tailwind:

   ```ts
   import "@nasven/ui/tokens.css";
   import "@nasven/ui/ui.css";
   ```

2. Use the React shells/primitives:

   ```tsx
   import { KaryaKshetraShell, StatusBadge } from "@nasven/ui";
   ```

3. Rules (Rule 25 §1): semantic tokens only — never raw hex in components;
   import primitives instead of hand-rolling `<button>`/`<table>`; change token
   values in `tokens.css` **and** `frontend/DESIGN.md` §3 together.

## Migration status

- `frontend/apps/docs` — greenfield consumer (Shell C contract).
- `frontend/apps/cowork` — **tokens consumed** from `@nasven/ui/tokens.css`
  (Phase 6a); only legacy slate/amber scale remaps remain in its `globals.css`
  until the auth screens migrate. Component-level shells/primitives adoption
  follows in per-screen PRs.
- `frontend/apps/account` — **tokens consumed** from `@nasven/ui/tokens.css`
  (Phase 6b): legacy ink/mist/saffron/signal/alert utilities are alias-only
  mappings in `app/globals.css` (zero raw values); the vault stays dark-first.
  Screen-level primitive adoption follows in per-screen PRs.
- `frontend/apps/admin` — **tokens consumed** from `@nasven/ui/tokens.css`
  (Phase 6c): legacy slate/amber/emerald/red/rose/sky/cyan/purple/orange
  utilities are alias-only mappings in `app/globals.css`, and the 95 raw hex
  utilities were replaced with semantic token classes (`bg-background`,
  `bg-surface`, …). Remaining raw colors live only in `middleware.ts` (standalone
  403 HTML that never loads the stylesheet) and `app/icon.tsx` (ImageResponse
  inline styles). Primitive/shell adoption follows per-screen.
- `frontend/apps/yagya-ashram` — **tokens consumed** from `@nasven/ui/tokens.css`
  (Phase 6d, Shell A — Sovereign Portal): legacy slate/amber/orange/emerald/sky/
  red/rose utilities are alias-only mappings in `app/globals.css`, all raw hex
  utilities were replaced with semantic token classes (`bg-background`,
  `bg-surface`, …), and `text-white`/`text-black`/`bg-black` became
  `text-foreground`/`text-accent-contrast`/`bg-background`. Remaining raw hex is
  the fixed light-ink print certificate block in `app/globals.css` and
  `app/icon.svg` art. Shell/primitives adoption follows per-screen.
- `frontend/apps/nasven-site` — **tokens consumed** from `@nasven/ui/tokens.css`
  (Phase 6e, Shell A — Sovereign Portal): legacy slate/cyan/indigo/blue/purple/
  sky/emerald/amber/orange/rose/red utilities are alias-only mappings in
  `app/globals.css` (cyan+indigo+blue+purple map to the canonical `--info`
  family to keep the tech-cyan identity), and all raw hex utilities were
  replaced with semantic token classes (`bg-background`, `bg-surface`,
  gradients → `from-background via-surface-2 to-background`); `text-white` →
  `text-foreground`, `bg-black/…` → `bg-background/…`. Previously silent
  non-standard steps (`slate-750`, `slate-850`) are now defined. Remaining raw
  hex is `app/opengraph-image.tsx` (ImageResponse inline styles) and
  `public/favicon.svg` art.
- `frontend/apps/navasanganakah-site` — **tokens consumed** from
  `@nasven/ui/tokens.css` (Phase 6f, Shell A — Sovereign Portal, dark-first):
  the inlined shadcn oklch palette and brand hex colors were replaced by
  token-derived `@theme inline` aliases (`primary` → `--accent`, surfaces →
  `--surface`/`--line`, muted text → `--muted`); legacy amber/emerald/green/
  yellow/orange/red utilities map to canonical accent/ok/warn/danger families;
  `text-white`/`text-black`/`border-white`/`bg-black` became
  `text-foreground`/`text-accent-contrast`/`border-line`/`bg-background`, and
  the arbitrary saffron `rgba()` shadows became `shadow-primary/<alpha>`.
  Remaining raw colors are only `app/icon.svg` art. The production build runs
  with webpack (`next build --webpack`) so the standalone output stays
  app-rooted for the OpenNext Cloudflare adapter while still resolving the
  symlinked `@nasven/ui` workspace package; standalone scripts also handle a
  nested `server.js` layout.
- `frontend/apps/acharypdt-site` — **tokens consumed** from `@nasven/ui/tokens.css`
  (Phase 6g, Shell A — Sovereign Portal, light manuscript theme): the Vite +
  Tailwind v4 brand palette (ivory/cream/sand/ink/maroon/saffron/gold/forest)
  became alias-only `@theme inline` mappings to canonical tokens; canonical
  semantic utilities (`bg-surface`, `border-line`, `text-accent-*`, `bg-ok/…`)
  are generated from tokens; SVG emblem colors use `var(--…)` tokens; raw
  white/black/green arbitrary utilities and `rgba()` shadows were replaced with
  semantic token classes. Only `index.html`/`SEO.tsx` `theme-color` metadata
  keeps a literal hex (browser meta requirement).
- `frontend/apps/astrology` — **tokens consumed** from `@nasven/ui/tokens.css`
  (Phase 6h, dual-theme light + dark): the 288-line forked light/dark palette in
  `app/globals.css` was removed; canonical semantic utilities plus alias-only
  `@theme inline` mappings for the legacy slate/amber/yellow/orange/red/rose/
  emerald/sky/blue/cyan/indigo/violet/purple families (mapped to canonical
  accent/warn/danger/ok/info tokens) now drive both themes. Raw `text-black`
  became `text-accent-contrast`, arbitrary gradient/glow colors became
  `to-background`/`bg-background/70`/`hero-glow`, and `text-gradient-vedic` +
  `.kundli-svg-box` use tokens (the cream chart-paper literal and
  `lib/billing.ts` Razorpay theme hex stay as documented exceptions).
- `frontend/apps/client-portal` — **tokens consumed** from `@nasven/ui/tokens.css`
  (Phase 6i, Shell B workspace, dark-first): the forked ink/mist/saffron/signal/
  alert palette became alias-only `@theme inline` mappings to canonical
  background/surface/foreground/muted/accent/ok/danger tokens; raw
  `bg-white`/`text-white`/`border-white` and the celestial-grid `rgba()`
  gradients became semantic utilities (`bg-surface`, `text-accent-contrast`,
  `border-line`, `color-mix()` token glows).
- `frontend/apps/consult` — **tokens consumed** from `@nasven/ui/tokens.css`
  (Phase 6j, Shell B workspace, warm trust-first light): the forked warm
  bg/surface/border/text/accent/gold/success/verified variables are now
  alias-only references to canonical tokens; legacy red/green/amber/orange/blue
  utilities map to the canonical danger/ok/accent/info families; raw
  `bg-white`/`text-white`/`border-gray`/`ring-orange` utilities became semantic
  utilities (`bg-surface`, `text-accent-contrast`, `border-line`,
  `ring-accent-border`); trust-card, CTA, input, star and chip styles use
  tokens, and the Next 16 build runs with webpack so the linked `@nasven/ui`
  package resolves outside the app root.
- `frontend/apps/vartalekh` — **tokens consumed** from `@nasven/ui/tokens.css`
  (Phase 6k, Shell B workspace, light-first): the gray neutral scale and the
  editorial purple/indigo brand family are alias-only `@theme inline` mappings
  to canonical tokens (purple → accent), with status families mapped to
  ok/danger/warn/info; typography plugin and Devanagari/Space Grotesk fonts kept.
  Screens migrate to canonical utilities screen-by-screen.
- **Palette-to-token swap (Phase 6l)**: the remaining raw Tailwind palette
  classes were replaced 1:1 with the semantic utilities their own alias block
  already mapped them to, so the rendered look is unchanged while the token
  indirection is now the only source of color: vartalekh (35 files, gray/white/
  black), astrology (54 files, slate; `bg-white/[0.0x]` overlays intentionally
  kept because `--color-white` is foreground there), admin (37 files, slate;
  modal scrims and saturated-button `text-white` kept), and nasven-site
  (20 files, slate). `navasanganakah-site`, `acharypdt-site`, `account`,
  `client-portal`, `consult`, `cowork`, `docs` and `yagya-ashram` have zero raw
  palette classes left.
- **Canonical color block registration (Phase 6m)**: `admin`, `nasven-site` and
  `navasanganakah-site` TSX already used canonical utilities (`bg-surface`,
  `text-foreground`, `border-line`, …) without registering those families in
  `@theme inline`, so Tailwind emitted no CSS for them (dead classes). The
  canonical block from `tokens.css` is now mapped in all three globals, verified
  against the built stylesheets.
- All other apps migrate one PR at a time (see `DESIGN_ARCHITECTURE.md` §6 order),
  each with Playwright desktop+mobile verification.
