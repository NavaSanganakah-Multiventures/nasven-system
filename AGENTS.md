# NASVEN एजेंट निर्देश (AGENTS.md)

## भाषा (Language)
- उपयोगकर्ता से हमेशा **देवनागरी हिंदी** में बात करें।
- तकनीकी शब्द, फ़ाइल पाथ, कमांड और कोड identifiers अंग्रेज़ी में ही रखें।
- जवाब सरल, स्पष्ट और संक्षिप्त रखें।

## प्रोजेक्ट गवर्नेंस और API परिवर्तन
- किसी भी काम से पहले `rules/00-SAMVIDHAN.md` और लागू active rules पढ़ें; archived rules को authority न मानें।
- API endpoint, route, controller, data model, SDK type या webhook बदलने से पहले `rules/27-api-versioning-and-contracts.md` और `backend/docs/api-versioning.md` पढ़ें।
- बदलाव से पहले compatible/breaking/internal classify करें; breaking change के लिए new major URL, migration guide और deprecation/sunset plan उसी PR में रखें।
- API बदलाव के साथ canonical `backend/docs/<module>.md` और relevant tests/docs अपडेट करें; existing v1 contract को silently न बदलें।

## प्रोजेक्ट स्कोप
- मुख्य काम: `frontend/apps/astrology` (frontend) और
  `backend/services/core-api/src/modules/astrology` (backend)।
- `flutter/astrology-offline` (ऑफ़लाइन ऐप) को तब तक न छुएँ जब तक
  उपयोगकर्ता स्पष्ट रूप से न कहे।

## UI / Design Rules (frontend + docs)
- `frontend/` या user-facing `docs/` बदलने से **पहले** AI एजेंट को
  `frontend/DESIGN.md` पढ़ना और `frontend-ui-engineering` skill load करना अनिवार्य है।
- Visual polish/redesign के लिए `impeccable`/`oil-ui`, component/tokens के लिए
  `shadcn`/`oh-my-design` skills देखें (`skills/`)।
- Marketing sites: clean grid/typography, interactive architecture cards, fast CTA
  (Cloudflare/AWS जैसी सफ़ाई)। Apps (`astrology`, `admin`, `account`, `cowork`):
  collapsible sidebar, top search/org switcher, data tables, status badges
  (Zoho Books/CRM जैसी discipline) — detail `frontend/DESIGN.md` में।
- Cowork app में astrology code/copy/endpoint नहीं; login और copy rules `DESIGN.md §4C`।
- UI बदलाव से पहले/बाद checks: `npm run ci:check-cowork-guards`,
  `frontend/apps/cowork` में `npx tsc --noEmit`, `npm run lint`, `npm run build`;
  GitHub Actions हर push/PR पर यही checks अपने-आप चलाता है।

### Mandatory Frontend Execution Protocol (Rule 25 §4)
`frontend/` या user-facing `docs/` बदलने से **पहले** एजेंट अनिवार्य रूप से:
1. `DESIGN_ARCHITECTURE.md`, `frontend/DESIGN.md`, `rules/25-ui-design-system.md`,
   target app का `MODULE_GUIDE.md`, और `frontend/packages/ui` (npm package @nasven/ui) के
   मौजूदा tokens/shells/primitives पढ़ें।
2. `skills/frontend-ui-engineering` load करें (visual polish/redesign पर
   `impeccable`/`oil-ui`, components/tokens पर `shadcn`/`oh-my-design`)।
3. App की shell तय करें: marketing → Sovereign Portal (Cloudflare/AWS जैसी साफ़
   grid/typography, interactive architecture cards, fast CTA); dashboard/app →
   Karya-Kshetra Workspace (Zoho जैसी collapsible sidebar, top search/`org_id`
   switcher, data tables, status badges); docs → Shastra Docs Shell।
   साझा UI हमेशा `frontend/packages/ui` से import करें — app में नया कच्चा
   `<button>`/`<table>`/hex color न लिखें।
बदलाव के **बाद** एजेंट अनिवार्य रूप से:
4. Touched app में `npx tsc --noEmit` + `npm run lint` (+ app-level बदलाव पर
   `npm run build`) चलाकर अपने बनाए errors ठीक करे।
5. Repo guards चलाए: `npm run ci:check-ui-guards`, `npm run ci:check-cowork-guards`,
   `npm run test:cowork`, `npm run build:node`, `npm run ci:check-limits`,
   `npm run ci:check-runtime-purity`, `npx tsx backend/scripts/ci/check-frontend-topology.ts`।
6. Playwright MCP (`.mcp.json`) से desktop + mobile screenshot/visual check करे
   (keyboard/focus, console errors, 320/768/1024/1440px responsive);
   तभी काम पूरा माना जाए। GitHub Actions हर push/PR पर यही guards चलाता है।

## Version Rules (Rule 21)
- **हर Play Store release से पहले** बदले गए app के `pubspec.yaml`
  में `version` को **bump** करना **अनिवार्य** है:
  - **Major feature** → `X.0.0+X`
  - **नया feature/fix** → `0.X.0+X`
  - **छोटा fix** → `0.0.X+X`
- Example: `0.1.0+1` → `0.2.0+2` → `0.2.1+3`
- **PR खोलने से पहले** version bump commit ज़रूरी है।
- Offline app में `lib/app_info.dart` का version और build भी मिलाएँ।
- संबंधित app की `distribution/whatsnew/` में हिंदी और अंग्रेज़ी release notes दें।
- **बिना version bump के Play deploy push न करें।**
