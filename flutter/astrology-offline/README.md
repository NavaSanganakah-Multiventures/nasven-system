# NASVEN Jyotish — Offline Android App

Offline Flutter Android app (**NASVEN Jyotish**) consolidated inside the
[`nasven-system`](https://github.com/NavaSanganakah-Multiventures/nasven-system)
monorepo under `flutter/astrology-offline/`.

A fully offline chart app for practising astrologers: clients, kundli (D1 /
Moon / D9), Vimshottari & 36-year Yogini dasha, panchang, instant Prashna
kundli, gochar, Gun Milan and local PDF reports. **No login, no server, no
network permission** — the astrologer's client data never leaves the phone.

The **Research** section adds graha spashta (true / mean / mandoch / sheeghroch)
for every graha and a location-aware **3D sky map** oriented to the lagna.
The map has a **live mode** (15-second updates), a **globe mode** that shows the
whole celestial sphere at once (front bright, back dimmed) with **free 360°
trackball rotation and inertia**, a **time-lapse** (10 minutes per second),
**full-screen**, search, constellation lines, a zodiac belt, tap-to-inspect and
planet-centre chips. A dome mode keeps the classic limited field of view.

Design: **नक्षत्र-रात** — deep indigo night sky, antique-gold accents, Rozha One
Devanagari serif headlines over Hind body text, a quiet nakshatra starfield in
the hero headers, and a gold-on-indigo launcher/self icon. Charts only: business
features live in the separate CRM app.

Built for speed: the main shell is **आज · जातक · गोचर · मिलान · पंचांग · सेटिंग्स**.
The app opens on **आज** — today's panchang (tithi, nakshatra, yoga, karana,
sunrise/sunset, Rahu Kaal) and the next 7 days of jātak birthdays, so the
day starts with the sky, not a to-do list. A jātak tap opens the kundli, and
a new jātak opens its chart immediately. Business features (consultations,
fees, reminders) are **not** in this app — they live in the separate CRM app.
No learning/quiz layer, no cloud account — just the chart work.

## Fast professional workflow

- Tap a jātak → the kundli opens immediately; the info button opens the details.
- Save a new jātak → the kundli opens without a second tap.
- The chart screen carries print/PDF, natal gochar, analysis and **Research** in
  its app bar.
- Research opens graha spashta (true / mean / mandoch / sheeghroch) and the 3D
  sky map, with a live mode, time slider and city picker.
- The birth form searches **36,000+ places inline** — Hindi, English, old and
  new spellings (Rajkot / Rājkot, Solapur / Sholapur, Bangalore / Bengaluru) —
  and fills latitude, longitude and time zone in one tap.
- Gun Milan has a searchable client picker and shows both kundlis side by side.

## Gun Milan

The Ashtakoota engine follows the classical rules: element-based varna, the
strict vashya table, the four inauspicious taras (1/3/5/7), graha maitri with
friend/neutral/enemy in both directions, the correct 27-nakshatra gana and yoni
tables, bhakoot, nadi, and Mangal dosha from Lagna, Moon and Venus.
`test/gun_milan_test.dart` covers the edge cases that used to be wrong.

| | |
|---|---|
| Package | `com.nasven.astrology.offline` |
| Version | [pubspec.yaml](pubspec.yaml) (app metadata in `lib/app_info.dart`) |
| Stack | Flutter 3.50.1 / Dart 3.5+, sqflite |
| Min Android | see `android/app/build.gradle.kts` |
| Gates | `flutter analyze` and `flutter test` in PR CI; check the candidate run for its result |

Cloud sync is **not shipped** in this build: `lib/sync/sync_feature.dart` keeps
the Rule 17 card hidden and the Android manifest carries no INTERNET
permission. The protocol, conflict law and transport stay in the repository for
a future release that adds the permission, an endpoint and an updated privacy
policy. Android Auto Backup is disabled, so client data cannot leave the phone
through a Google Drive backup either.

## Build

```bash
flutter pub get
flutter analyze
flutter test
flutter build apk --release --split-per-abi
flutter build appbundle --release
```

Checks run automatically via `.github/workflows/flutter-offline-check.yml`, and
Play Store releases are built by `.github/workflows/deploy-astrology-play.yml` on
pushes to `main`.

### Release secrets

| Secret | Purpose |
|---|---|
| `KEYSTORE_BASE64` | `base64 -w0 nasven-jyotish-upload.jks` |
| `KEYSTORE_PASSWORD` | upload keystore password |
| `KEY_ALIAS` | key alias |
| `KEY_PASSWORD` | key password |
| `R2_*` (optional) | mirror the release files to Cloudflare R2 |

Without the keystore secrets the workflow still builds an unsigned bundle and
says so in the run summary.

### Google Play deployment (main → production)

`.github/workflows/deploy-astrology-play.yml` runs when app code lands on `main`
(`lib/`, `assets/`, `android/`, `pubspec.*`). It builds a **signed AAB** and
uploads it to the Play **production** track. Docs/workflow-only merges do not
deploy.

Required secrets:

| Secret | Purpose |
|---|---|
| `PLAY_SERVICE_ACCOUNT_JSON` | Play Developer API service-account JSON |
| `KEYSTORE_BASE64` / `KEYSTORE_PASSWORD` / `KEY_ALIAS` / `KEY_PASSWORD` | upload key |

Setup:

1. Create the app in Play Console with package `com.nasven.astrology.offline`.
2. Enable **Google Play Android Developer API** in Google Cloud.
3. Create a service account, download its JSON key, and store it as
   `PLAY_SERVICE_ACCOUNT_JSON`.
4. In Play Console → **Users and permissions**, invite the service-account
   email and grant release access to this app.
5. The version code is automatic: `100000 + GITHUB_RUN_NUMBER`.

The first production push can fail if the app has never had an earlier track.
In that case run **Actions → Deploy to Google Play → Run workflow** with
`track = internal` once, then merge to `main` (or dispatch with
`track = production`).

## Docs

- `MODULE_GUIDE.md` — implemented features, file-by-file map and current gaps.
- `PLAN.md` — product scope and the original milestone plan.
- Backend sync contract (in this monorepo):
  `backend/docs/mobile-sync.md` — the app is offline-first; sync is optional
  and not enabled yet.
