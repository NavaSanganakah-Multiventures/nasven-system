# NASVEN Jyotish — Offline (Android) — PLAN

**Status: PLANNED.** Planning document only. No app code yet.

A fully offline, NASVEN-branded Android app for practising astrologers. No
login, no server, no network call. Sold as a one-time purchase. The astrologer's
clients' data never leaves the phone.

---

## 1. Scope of v1

| Area | In v1 | Out of v1 |
| --- | --- | --- |
| Charts | लग्न कुण्डली (D1), चन्द्र कुण्डली, नवांश (D9) | D10, D7, D30, ষোড়শবর্গ |
| Timing | विंशोत्तरी महादशा, अंतर्दशा | प्रत्यंतर, योगिनी, चर दशा |
| Panchang | तिथि, नक्षत्र, योग, करण, वार, सूर्योदय/सूर्यास्त | मुहूर्त खोज, होरा, चौघड़िया |
| Gochar | saved chart के विरुद्ध गोचर | वर्षफल, सड़ेसाती विश्लेषण |
| Clients | पूरा CRUD, खोज, आर्काइव | multi-user, sync |
| CRM | परामर्श-लॉग, शुल्क, फ़ॉलो-अप, जन्मदिन/विवाह वर्षगाँठ | WhatsApp भेजना, invoice/GST (Books में है) |
| Report | HTML → Android print → PDF | email/WhatsApp से सीधे भेजना |
| Data | local SQLite, JSON export/import | cloud backup |

## 2. Data model (local SQLite, `drift`)

```
astrologer_profile   id, name, firm_name, phone, email, address,
                     logo_path, signature_path, footer_note, updated_at

clients              id, name, father_name, mother_name, grandfather_name,
                     gender, dob, tob, tz_offset, place_name, lat, lon,
                     description, is_archived, created_at, updated_at

charts               id, client_id, chart_type (d1|moon|d9), engine_version,
                     payload_json, computed_at

consultations        id, client_id, held_on, mode (call|whatsapp|person),
                     subject, notes, fee_paise, follow_up_on, status

reminders            id, client_id, due_on, kind (birthday|anniversary|
                     followup|muhurat|custom), note, is_done

reports              id, client_id, chart_id, template_version,
                     generated_at, file_path
```

Rules that matter:

1. **`engine_version` on every chart.** When the engine changes, we know which
   saved charts are stale and recompute them. Without this, a fix like the frame
   bug becomes unprovable on old data.
2. **Birth data is the source of truth; charts are a cache.** Recompute from
   birth data, never edit a chart by hand.
3. **Money in paise, integer.** No floats in a ledger.
4. **Soft delete only** (`is_archived`). An astrologer never loses a client.

## 3. Screens (nine, no more)

1. **Setup** — astrologer profile, first run, editable later.
2. **Clients** — list, search, sort by name / last visit / next follow-up.
3. **Client detail** — tabs: विवरण · कुण्डली · परामर्श · शुल्क · रिमाइंडर.
4. **Client add / edit** — the birth form.
5. **Chart** — tabs: लग्न · चन्द्र · नवांश · ग्रह · दशा · पंचांग · गोचर.
6. **Report preview** — the HTML page, then Android print.
7. **Consultation entry** — date, mode, subject, notes, fee, follow-up.
8. **Reminders** — today / this week / overdue.
9. **Backup** — export a JSON file, import it back.

## 4. CRM, small on purpose

The CRM answers three questions an astrologer actually asks:

- **Who am I meeting today?** — consultations for the date, with the client's chart one tap away.
- **Whom have I not spoken to?** — follow-ups due and overdue.
- **What did this client pay me, and when?** — a simple ledger per client, monthly total on the home screen.

Deliberately absent: pipelines, deal stages, email campaigns, multi-user roles.
Those exist in `nasven-system`'s CRM. This is a pocket diary, not an ERP.

## 5. Build order — one PR each

| # | PR | Contents | Files |
| --- | --- | --- | --- |
| 1 | `docs/mobile-astrology-plan` | this document | 1 |
| 2 | `feat/mobile-scaffold` | Flutter project, drift schema v1, setup screen, CI | 8 |
| 3 | `feat/astro-core-charts` | ephemeris vendored, D1 + moon + D9, golden tests | 6 |
| 4 | `feat/astro-core-dasha-panchang` | Vimshottari, tithi/yoga/karana/vara, sunrise/sunset | 6 |
| 5 | `feat/mobile-clients` | client list, add, edit, search | 8 |
| 6 | `feat/mobile-chart-screens` | the seven chart tabs | 8 |
| 7 | `feat/mobile-report-print` | HTML template, token substitution, print | 5 |
| 8 | `feat/mobile-crm` | consultations, fees, reminders | 8 |
| 9 | `feat/mobile-backup` | JSON export/import | 3 |

Each stays inside 400 lines and 8 files (Rule 14 §9.3) and the 250-line file cap
(Rule 12). Where a screen will not fit, split the widget from the logic rather
than raising the cap.

## 6. Engine decisions already fixed

- **Astronomy:** `astro_ephemeris`, pure-Dart port of Astronomy Engine 2.1.19,
  MIT, vendored into the repo. No FFI, no Swiss Ephemeris, no licence fee.
- **Gaps we write ourselves:** sunrise/sunset (the package has none) and Lahiri
  ayanamsa.
- **Vedic layer:** ported from the existing engine in `nasven-system`, proven
  function by function against golden fixtures produced by that engine.
- **Report:** HTML + CSS, Devanagari font embedded as base64, printed through
  Android's print adapter. Proven in PR #213. The `pdf` Dart package cannot shape
  Devanagari and is out.

## 7. Two things that will decide whether this feels trustworthy

1. **Every chart shows its engine version and its ayanamsa.** An astrologer who
   can see "लाहिरी · इंजन 1.0.3" on the print can defend the numbers to a client.
2. **A chart never changes silently.** If the engine changes, old charts are
   marked stale and the astrologer is asked before they are recomputed.
