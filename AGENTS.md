# NASVEN एजेंट निर्देश (AGENTS.md)

## भाषा (Language)
- उपयोगकर्ता से हमेशा **देवनागरी हिंदी** में बात करें।
- तकनीकी शब्द, फ़ाइल पाथ, कमांड और कोड identifiers अंग्रेज़ी में ही रखें।
- जवाब सरल, स्पष्ट और संक्षिप्त रखें।

## प्रोजेक्ट स्कोप
- मुख्य काम: `frontend/apps/astrology` (frontend) और
  `backend/services/core-api/src/modules/astrology` (backend)।
- `flutter/astrology-offline` (ऑफ़लाइन ऐप) को तब तक न छुएँ जब तक
  उपयोगकर्ता स्पष्ट रूप से न कहे।

## UI / Design Rules (frontend + docs)
- `frontend/` या user-facing `docs/` बदलने से **पहले** AI एजेंट को
  `frontend/DESIGN.md` पढ़ना और `frontend-ui-engineering` skill load करना अनिवार्य है।
- Visual polish/redesign के लिए `impeccable`/`oil-ui`, component/tokens के लिए
  `shadcn`/`oh-my-design` skills देखें (`.opencode/skills/`)।
- Marketing sites: clean grid/typography, interactive architecture cards, fast CTA
  (Cloudflare/AWS जैसी सफ़ाई)। Apps (`astrology`, `admin`, `account`, `cowork`):
  collapsible sidebar, top search/org switcher, data tables, status badges
  (Zoho Books/CRM जैसी discipline) — detail `frontend/DESIGN.md` में।
- Cowork app में astrology code/copy/endpoint नहीं; login और copy rules `DESIGN.md §4C`।
- UI बदलाव से पहले/बाद checks: `npm run ci:check-cowork-guards`,
  `frontend/apps/cowork` में `npx tsc --noEmit`, `npm run lint`, `npm run build`;
  GitHub Actions हर push/PR पर यही checks अपने-आप चलाता है।

## Version Rules (Rule 22)
- **हर Play Store release से पहले** `flutter/astrology-app/pubspec.yaml`
  में `version` को **bump** करना **अनिवार्य** है:
  - **Major feature** → `X.0.0+X`
  - **नया feature/fix** → `0.X.0+X`
  - **छोटा fix** → `0.0.X+X`
- Example: `0.1.0+1` → `0.2.0+2` → `0.2.1+3`
- **PR खोलने से पहले** version bump commit ज़रूरी है।
- Workflow versionCode (100000+run) build number के लिए है;
  `pubspec.yaml` का version+number user-facing version है।
- **बिना version bump के Play deploy push न करें।**
