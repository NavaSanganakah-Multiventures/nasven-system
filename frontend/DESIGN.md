# NASVEN Design System (`frontend/DESIGN.md`)

यह दस्तावेज़ NASVEN के सभी frontend surfaces के लिए एक ही design language तय करता है।
कोई भी AI एजेंट या developer `frontend/` या user-facing `docs/` बदलने से **पहले**
यह फ़ाइल और `frontend-ui-engineering` skill ज़रूर पढ़े।

## 1. कब कौन सी skill load करें

| काम | ज़रूरी skills (`.opencode/skills/`) |
|---|---|
| कोई भी UI/page/component बदलाव | `frontend-ui-engineering` + यह `DESIGN.md` |
| Visual polish, layout critique, redesign | `impeccable`, `oil-ui` |
| Component library / shadcn/ui / tokens | `shadcn`, `oh-my-design` |
| Marketing site, landing page | `oh-my-design` (references: Cloudflare, Stripe, Vercel) + `impeccable` |
| App shell (sidebar, tables, forms) | `oh-my-design` (references: Linear, Notion) + `frontend-ui-engineering` |
| Accessibility review | `frontend-a11y`, `a11y-architect` |

Reference files: `.opencode/skills/oh-my-design/references/{linear.app,stripe,vercel,cloudflare,notion,raycast}.md`.
Reference के tokens/patterns सीखें, brand/logo/copy copy न करें — NASVEN tokens हमेशा ऊपर हैं।

## 2. Brand foundation

- **Brand**: NASVEN (नास्वेन) — शांत, भरोसेमंद, भारतीय भाषा-first technology brand.
- **भाषा**: UI copy देवनागरी हिंदी में; technical terms (API, OIDC, cron, workspace) English में सही।
- **Logo mark**: orbit — केंद्र में solid circle + बाहर dashed orbit ring (accent color).
  `frontend/apps/cowork/public/icon.svg` इसका canonical SVG है।
- **Personality**: precise, calm, dense-but-readable, no hype.
- **AI aesthetic से बचें**: purple/indigo gradient soup, हर जगह `rounded-2xl`, stock
  card grids, oversized empty padding, layered shadows, generic hero copy, placeholder lorem ipsum.

## 3. Tokens (source of truth: `frontend/packages/ui/tokens.css`)

Color सिर्फ़ semantic tokens से लें — raw hex components में नहीं। Light + dark दोनों themes
`@theme inline` के ज़रिए Tailwind utilities (`bg-surface`, `border-line`, `text-foreground`,
`text-muted`, `bg-accent`, `text-accent-contrast`) के रूप में उपलब्ध हैं।

### Light theme

| Token | Value | उपयोग |
|---|---|---|
| `--background` | `#f7f8fc` | page ground |
| `--surface` | `#ffffff` | cards, sidebar, inputs |
| `--surface-2` | `#eef2f9` | subtle bands, hover fills |
| `--line` | `#e1e7f1` | borders, dividers |
| `--line-strong` | `#cbd5e1` | emphasized borders, hover outlines |
| `--foreground` | `#0d1526` | primary text |
| `--muted` | `#5b6b83` | secondary/helper text |
| `--accent` | `#b45309` | primary buttons, active nav, brand mark |
| `--accent-strong` | `#d97706` | focus ring, highlights |
| `--accent-pressed` | `#93420f` | button hover/pressed |
| `--accent-soft` | `#fdf1e5` | active nav pill, badges |
| `--accent-border` | `#ecd9c6` | soft accent border |
| `--accent-contrast` | `#ffffff` | text on accent |
| `--ok` / `--ok-soft` / `--ok-border` | `#2e7d4f` / `#e9f4ec` / `#bcd8c6` | success |
| `--info` / `--info-soft` / `--info-border` | `#0369a1` / `#e0f2fe` / `#bae6fd` | informational badges, telemetry |
| `--warn` / `--warn-soft` / `--warn-border` | `#b45309` / `#fdf1e5` / `#ecd9c6` | warnings, pending states |
| `--danger` / `--danger-strong` / `--danger-soft` / `--danger-border` | `#b3261e` / `#8a2019` / `#fbeae8` / `#e3b3ae` | error, destructive |
| `--hover` | `#eef2f9` | hover fill on nav/list items |
| `--chip-bg` | `#f1f5fb` | neutral chips |

### Dark theme (`.dark`)

Same semantic tokens, values `globals.css` के `.dark` block में override होती हैं
(`--background: #070a14`, `--surface: #0d1527`, `--foreground: #e2e8f0`, `--accent: #fbbf24`, आदि)।
कोई component theme-specific color hardcode न करे।

### Scale

- **Spacing**: 4px grid — `4, 8, 12, 16, 20, 24, 32, 40, 48, 64`. Arbitrary values (13px, 17px) नहीं।
- **Radius**: sm `8px` · md `11px` · lg `16px` · xl `24px` (composer) · pill `999px`.
- **Type scale**: page title `clamp(26px, 3.4vw, 38px)/1.15 750` · section title `22–26px 700` ·
  card title `16px 700` · body `15px/1.65` · helper `13px/1.5` · label `11.5px 700 tracking .06em`.
- **Font stack** (canonical: `frontend/packages/ui/tokens.css` `--font-sans`):
  `"Inter", "Noto Sans Devanagari", "Nirmala UI", "Mangal", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`.
  Latin glyphs Inter से, Devanagari glyphs per-character fallback से Noto Sans
  Devanagari पर आएँ — दोनों fonts हमेशा साथ declare हों।
- **Shadow**: `0 10px 28px rgba(15, 23, 42, .10)` composer फ़ॉल्ड; cards flat by default,
  hover पर हल्का border + shadow। Layered glow shadows नहीं।
- **Focus**: हर interactive element पर `:focus-visible { outline: 2px solid var(--accent-strong); outline-offset: 2px }`.
- **Touch target**: minimum `44px` height primary actions; icon buttons minimum `36px` visual, `44px` hit area जहाँ possible हो।

## 4. Surface modes

### A. Marketing sites
(`frontend/apps/nasven-site`, `navasanganakah-site`, `acharypdt-site`, `yagya-ashram` marketing pages,
`frontend/apps/astrology` public landing)

- **Grid**: 12-column max-width `1120–1200px`, clear 8px/16px gutters; sections अलग करने के लिए
  spacing scale और hairline borders, बड़े empty bands नहीं।
- **Typography**: बड़ा, तेज़ हेडलाइन (one idea per section), स्पष्ट subhead, scannable bullets.
- **Hero**: left-aligned headline + one-line value prop + primary CTA + secondary link;
  background पर subtle grid/radial texture, full-screen gradient नहीं।
- **Interactive architecture cards**: product/system architecture को 3–6 cards या diagram में
  दिखाएँ — हर card में icon/label, 1-line role, और hover/focus पर detail highlight। Real
  labels (Modules, API, Data, Auth) — "Feature 1" जैसी placeholder copy नहीं।
- **CTA**: above the fold primary action + page के अंत में repeat; button contrast WCAG AA,
  44px+ height, verb-first label ("शुरू करें", "Plan देखें").
- **Reference direction**: Cloudflare/AWS जैसी clean grid + typography, Vercel जैसी sharp
  monochrome restraint, Stripe जैसी precise hierarchy।

### B. Product apps
(`astrology`, `admin`, `account`, `cowork`, `consult`, `client-portal`, `vartalekh`)

- **App shell** (Zoho Books/CRM जैसी discipline):
  - **Sidebar**: collapsible; brand mark ऊपर, primary action (नया/New), icon+label nav,
    active state accent-soft pill, recent items list, नीचे service status + settings + user card
    (नाम/ईमेल + logout)। Mobile `< 760px` पर icon-only rail (labels aria-label/title से)।
  - **Top bar**: page title, search/filter, org/account switcher, notifications/avatar जहाँ लागू हो।
  - **Content**: max-width container, section header (title + 1-line description + primary action),
    consistent 16px gaps।
  - **Data tables**: sticky header, zebra/hover row state, numeric columns right-aligned,
    sortable columns में `aria-sort`, loading skeleton rows, empty state (icon + message + CTA),
    error state (message + retry), pagination/filter URL state।
  - **Forms**: visible `<label>` (placeholder कभी label का विकल्प नहीं), inline validation
    (error text + `aria-invalid` + `aria-describedby`), saving/disabled state, destructive action
    के लिए confirm।
  - **Status badges**: text + color दोनों; neutral / success / warning / danger variants;
    color अकेला information न दें (icon या label साथ में)।
  - **Composer/chat workspace** (`cowork`): centered max-width column, welcome heading + 2–3
    real use-case suggestion cards, persistent composer with attach + agent select + send,
    streaming typing indicator (`aria-live="polite"`), message bubbles flat surfaces with
    distinct user accent fill, empty/error states स्पष्ट।
- **Account/auth screens** (`account`, `cowork` guest/login, OIDC callback):
  - एक ही centered card pattern: brand mark + title + 1-line explanation + primary CTA +
    secondary links (register/forgot password/help)।
  - Session-expired जैसी स्थितियों पर `role="alert"` banner message।
  - Auth handoff/callback screens loading spinner + `aria-live` status दिखाएँ; failure पर
    error card + retry + home link।
  - Login forms account app पर ही रहते हैं (single login); दूसरी apps OIDC handoff करें।

### C. Cowork-specific rules

- `cowork` एक अलग app/domain (`cowork.nasven.com`) है — astrology code/copy/endpoint import न करे।
- Copy सामान्य workspace use-cases पर: दस्तावेज़ सारांश, ईमेल ड्राफ़्ट, प्रतिवेदन, तालिका विश्लेषण,
  नियत कार्य, ज्ञान आधार।
- Auth state: guest landing + loading screen + signed-in workspace + logout/user menu सब
  `AuthProvider` से; `fetchMe` केवल core `/api/v1/auth/me` इस्तेमाल करे।

## 5. Components (base rules)

- **Buttons**: `accent` (primary fill, hover `--accent-pressed`), `ghost` (surface + border),
  `ghost-danger` (danger hover), icon-button (36–44px circle/square)। Disabled state opacity
  + `cursor: default`; loading state text/spinner बदलें, layout jump न हो।
- **Cards**: `surface` background, `1px solid var(--line)`, radius `16px`, padding `18px`,
  title + description + meta chips + actions।
- **Inputs**: surface bg, line border, radius `11px`, focus border accent + focus-visible ring,
  font inherit `14.5px`, min-height `40px`।
- **Chips/badges**: pill, `12px`, chip-bg/line; accent badge soft accent bg + accent text।
- **Banners**: error (`--danger-soft`/`--danger-border`/`--danger-strong`) और success
  (`--ok-soft`/`--ok-border`/`--ok`) tokens; `role="alert"` error पर, success पर `role="status"`।
- **Loading**: content areas में skeleton (pulse), transient actions में spinner; कभी blank screen नहीं।
- **Empty states**: कारण + अगला कदम (CTA)।
- **Icons**: inline SVG (stroke 1.8, 24 viewBox) या `lucide-react`; सभी decorative icons
  `aria-hidden="true"`, icon-only buttons पर `aria-label`।

## 6. Accessibility (WCAG 2.2 AA)

- Contrast: normal text ≥ 4.5:1, large text ≥ 3:1, UI borders/components ≥ 3:1.
- सभी कार्य keyboard से हों; logical tab order; focus visible; modals में focus trap + Esc।
- Skip link हर app layout में: `<a class="skip-link" href="#main-content">मुख्य सामग्री पर जाएँ</a>`
  और target `<main id="main-content">`।
- Semantic landmarks: `<header>`, `<nav>`, `<main>`, `<aside>`, headings क्रम h1 → h2 → h3।
- ARIA: `aria-live="polite"` streaming/status, `role="alert"` errors, `aria-current="page"` active nav,
  switches पर `role="switch"`/`aria-checked` या checkbox label।
- Reduced motion: `prefers-reduced-motion` पर animations/transitions बंद (globals.css में मौजूद)।
- Touch targets ≥ 44px primary, ≥ 36px dense controls; responsive 320 / 768 / 1024 / 1440px।

## 7. Motion & performance

- Durations `150–250ms`, ease-out; hover/focus transitions हल्के। Decorative infinite
  animations नहीं (spinner/typing को छोड़कर)।
- `next/image` या unoptimized inline images पर explicit size; layout shift रोकें।
- No new dependency सिर्फ़ styling के लिए — मौजूदा stack (Tailwind v4, inline tokens, lucide-react)
  काफ़ी है।

## 8. Agent workflow (अनिवार्य)

`frontend/` या user-facing `docs/` बदलने से पहले:

1. `frontend/DESIGN.md` पढ़ें और `.opencode/skills/frontend-ui-engineering/SKILL.md` load करें।
2. Surface mode चुनें (marketing vs app) और ज़रूरत पर `impeccable`/`oil-ui`/`oh-my-design` references देखें।
3. बदलाव के बाद चलाएँ (CI भी यही चलाता है):
   - `npm run ci:check-cowork-guards`
   - `npm run test:cowork`
   - `npm run build:node`
   - `npm run ci:check-limits`
   - `npm run ci:check-runtime-purity`
   - `npx tsx backend/scripts/ci/check-frontend-topology.ts`
   - `frontend/apps/cowork` में `npx tsc --noEmit`, `npm run lint`, `npm run build`
4. UI change के लिए verification checklist (frontend-ui-engineering):
   loading/empty/error/success states, keyboard nav, focus ring, contrast, responsive 320–1440px,
   Hindi copy सही (technical terms English), कोई console error नहीं।

## 9. Do / Don't

**Do**: semantic tokens, 4px spacing scale, 44px targets, clear hierarchy, meaningful states,
real Hindi copy, flat borders, single accent.

**Don't**: raw hex in components, purple gradients, `rounded-2xl` everywhere, stock card grids,
oversized hero padding, placeholder English copy on Hindi screens, astrology copy in cowork,
icon-only buttons without labels, color-only status, framer-motion जैसी नई dependency बिना ज़रूरत।
