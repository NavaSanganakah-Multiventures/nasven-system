# NASVEN Jyotish — Offline (Android)

**Status: v1 IMPLEMENTED.** The 9 v1 milestones are implemented and covered by
tests. Rule 17 Sovereign Cloud Sync is **BUILT BUT HIDDEN**: the envelope, the
conflict law, the sync run, the SQLite outbox and the HTTPS transport all exist
and are tested, but `lib/sync/sync_feature.dart` keeps the UI off and the
Android manifest carries no INTERNET permission, so the shipping build stays
air-gapped. Both **Kundli PDF/print reports** and **Gun Milan 36-guna
PDF/print reports** are implemented offline with embedded Devanagari fonts and
share/print preview.

Product: a fully offline, NASVEN-branded Android chart app sold to astrologers
as a one-time purchase. No login, no server, no network call. The astrologer's
clients' data never leaves the phone.

Plan: `PLAN.md` in this folder.

## What exists today

| Piece | File |
| --- | --- |
| Project + dependencies | `pubspec.yaml` |
| Lint rules | `analysis_options.yaml` |
| App entry, routes | `lib/main.dart` |
| Local database, profile read/write | `lib/data/app_database.dart` |
| Schema v1 | `lib/data/schema.sql` |
| First-run setup | `lib/screens/setup_screen.dart` |
| Schema guard tests | `test/schema_test.dart` |
| Vedic & Astronomy constants | `lib/engine/constants.dart` |
| Lahiri Ayanamsa engine | `lib/engine/ayanamsa.dart` |
| 9 Planets Sidereal Ephemeris | `lib/engine/ephemeris.dart` |
| Ascendant (Lagna) engine | `lib/engine/lagna.dart` |
| D1, Moon, D9 Kundli calculator | `lib/engine/chart_calculator.dart` |
| Chart engine verification suite | `test/chart_engine_test.dart` |
| Vimshottari Dasha engine | `lib/engine/dasha.dart` |
| Vedic Panchang engine (elements at sunrise; 60-karana cycle corrected Dec 2026; moonrise/moonset + tithi/nakshatra end times) | `lib/engine/panchang.dart` |
| Vedic Panchang engine (elements at sunrise; karana per the printed 7-cycle scheme, verified Dec 2026) | `lib/engine/panchang.dart` |
| Dasha & Panchang test suite | `test/dasha_panchang_test.dart` |
| Client model & UTC converter | `lib/data/client.dart` |
| Client repository (SQLite) | `lib/data/client_repository.dart` |
| Client list screen with search | `lib/screens/clients_screen.dart` |
| Client add / edit birth form | `lib/screens/client_form_screen.dart` |
| Client detail overview hub | `lib/screens/client_detail_screen.dart` |
| Client test suite | `test/client_test.dart` |
| North Indian Diamond Chart (graha-colour chips, gold double-rule) | `lib/widgets/north_indian_chart.dart`, `lib/theme/graha_colors.dart` |
| Gun Milan (Ashtakoota) engine + tables | `lib/engine/gun_milan.dart`, `lib/engine/gun_milan_tables.dart` |
| Match screen + searchable client picker | `lib/screens/match_screen.dart`, `lib/widgets/client_picker.dart` |
| Gun Milan edge-case tests | `test/gun_milan_test.dart` |
| Seven-Tab Kundli Screen | `lib/screens/chart_screen.dart` |
| Visual Chart Tab (D1, Moon, D9, Gochar) | `lib/screens/tabs/chart_view_tab.dart` |
| Planetary Positions Tab | `lib/screens/tabs/grahas_tab.dart` |
| Vimshottari Dasha Tab | `lib/screens/tabs/dasha_tab.dart` |
| Vedic Panchang Tab | `lib/screens/tabs/panchang_tab.dart` |
| Chart pipeline test suite | `test/chart_screen_test.dart` |
| A4 HTML report & SVG Kundli generator (print palette = app tokens) | `lib/report/report_generator.dart` |
| Native print adapter & local file saver | `lib/report/platform_printer.dart` |
| Report preview screen | `lib/screens/report_preview_screen.dart` |
| Report action buttons (print / PDF share / HTML) | `lib/report/report_actions.dart` |
| Report file-name law (safe, Devanagari-aware) | `lib/report/report_file_name.dart` |
| Report file-name test suite | `test/report_file_name_test.dart` |
| Report generation test suite | `test/report_generator_test.dart` |
| Backup service & Rule 17 sync settings | `lib/data/backup_service.dart` |
| Sealed backup envelope (AES-256-GCM + PBKDF2) | `lib/data/backup_crypto.dart` |
| Backup files on disk (sealed, legacy read) | `lib/data/backup_vault.dart` |
| Restore flow (pick, unlock, confirm) | `lib/screens/backup_restore_flow.dart` |
| Passphrase prompt / backup file chooser | `lib/widgets/passphrase_prompt.dart`, `lib/widgets/backup_file_picker.dart` |
| Backup & Sync settings hub | `lib/screens/backup_screen.dart` |
| Backup, crypto & vault test suite | `test/backup_test.dart`, `test/backup_crypto_test.dart` |
| Chart cache with staleness law | `lib/data/chart_repository.dart`, `lib/engine/chart_freshness.dart` |
| Birth-edit chart invalidation | `lib/data/chart_invalidation.dart` |
| Chart payload codec (store/read) | `lib/data/chart_codec.dart` |
| Chart freshness, codec & cache tests | `test/chart_freshness_test.dart`, `test/chart_codec_test.dart`, `test/chart_invalidation_test.dart`, `test/repository_cache_test.dart` |
| Coordinate / UTC-offset formatting | `lib/data/geo_format.dart` |
| Month panchang isolate worker | `lib/engine/panchang_month.dart` |
| Sync UI feature flag (off) | `lib/sync/sync_feature.dart` |
| Version shown in Settings | `lib/app_info.dart` |
| Rule 17 sync envelope (§4.1) | `lib/sync/sync_envelope.dart` |
| Conflict resolution law (§4.3) | `lib/sync/conflict_resolver.dart` |
| Sync run: push, pull, resolve | `lib/sync/sync_engine.dart` |
| Transport interface + HTTPS transport (UI hidden) | `lib/sync/sync_transport.dart`, `lib/sync/http_sync_transport.dart` |
| Sync envelope, conflict & engine tests | `test/sync_envelope_test.dart`, `test/sync_engine_test.dart` |
| Modern Vedic Material 3 Theme ("नक्षत्र-रात": indigo+gold, Rozha One/Hind) | `lib/theme/app_theme.dart`, `lib/theme/design_tokens.dart`, `lib/theme/theme_components.dart` |
| Hero starfield motif | `lib/theme/starfield_painter.dart` |
| Motion: page transitions, list stagger, sun arc | `lib/theme/page_transitions.dart`, `lib/widgets/entrance.dart`, `lib/widgets/sun_arc.dart` |
| Empty-state sky line art + ॐ divider | `lib/widgets/sky_line_art.dart` |
| Live Sky Gochar & Transit screen | `lib/screens/live_gochar_screen.dart` |
| Research engine: mean elements, spashta rows, sky frame | `lib/engine/mean_elements.dart`, `graha_research.dart`, `sky_frame.dart`, `bright_stars.dart` |
| Research screen + 3D sky map | `lib/screens/research/`, `lib/widgets/sky_map_painter.dart`, `lib/widgets/sky_map_view.dart` |
| Research tests | `test/mean_elements_test.dart`, `test/graha_research_test.dart`, `test/sky_frame_test.dart`, `test/research_widget_test.dart` |
| "आज" tab (today's panchang at Ujjain + next-7-days birthdays; CRM removed in v0.11) | `lib/screens/today_screen.dart`, `lib/data/today_summary.dart`, `lib/widgets/today_tiles.dart` |
| "आज" dashboard rule tests | `test/today_summary_test.dart` |
| 6-Tab Bottom Navigation Shell (आज first) | `lib/screens/home_shell_screen.dart` |
| Theme & Gochar tests | `test/theme_test.dart` |
| Engine data guards | `test/vimsopaka_test.dart`, `test/ashtakavarga_test.dart`, `test/gun_milan_test.dart` |
| ग्रह परिचय — classical graha associations, each field with its text | `lib/engine/graha_reference.dart`, `test/graha_reference_test.dart` |
| ग्रह परिचय screen (index of nine, or one graha) | `lib/screens/analysis/graha_reference_screen.dart` |
| पाया / राशि / दोष जानकारी — standalone page + 'पाया / राशि' kundli tab between Lagna (D1) and Chandra | `lib/screens/dosha_info_screen.dart` (`DoshaInfoScreen` + shared `DoshaInfoBody`), `lib/engine/dosha.dart`, `lib/engine/kundli_basic.dart` |
| The two mandatory notices, word for word | `lib/content/notices.dart` |
| CI | `.github/workflows/flutter.yml` |

## Gun Milan rules

`lib/engine/gun_milan.dart` follows the classical Ashtakoota:

- **वर्ण** by element: fire → क्षत्रिय, earth → वैश्य, air → शूद्र, water →
  ब्राह्मण. The groom's varna must be equal or higher.
- **वश्य**: fractional book matrix (½ points exist) over degree-refined
  half-sign classes (धनु/मकर split at 15°) — see `gun_milan.dart`.
- **तारा**: inclusive count from one nakshatra to the other, reduced to 1..9;
  Vipat/Pratyak/Naidhana (3/5/7) are inauspicious, Janma (1) counts good.
  1.5 points per good direction (fractional, as in the koota chakras).
- **ग्रह मैत्री**: friend/neutral/enemy in both directions, scoring
  5/4/3/1/0.5/0 (enemy+neutral is a half point). पञ्चधा मैत्री (naisargika +
  tatkalika) is computed for display only and never changes the score.
  The Moon-lord key must be `चंद्र` (anusvara), matching `rashiLordsHindi`;
  mixing it with the graha's display name `चन्द्र` made every Moon relation
  neutral.
- **गण and योनि** use the standard 27-nakshatra mapping. The old tables had
  Ardra and Swati in the wrong gana and most yonis shifted; the enemy pairs
  (अश्व–महिष, गज–सिंह, मेष–वानर, सर्प–नकुल, श्वान–मृग, मार्जार–मूषक,
  गौ–व्याघ्र) now score 0.
- **गण scoring** (corrected Dec 2026): same gana 6, देव–मनुष्य 5,
  मनुष्य–राक्षस 1 (was missing), देव–राक्षस 0. Some texts score two of these
  cells asymmetrically; the symmetric textbook table is used and flagged.
- **योनि matrix** (re-derived Dec 2026): the full 14×14 BPHS animal-affinity
  table, verified against two independent implementations (they differ only
  on Horse–Deer). The nakshatra→animal mapping follows the published
  14-animal convention (हस्त = महिष, शतभिषा = अश्व, भाद्रपद जोड़ी = सिंह/गौ);
  a second tradition with a 15th yoni (नर) exists — see PR notes.
- **भकूट** uses the standard pairs (2/12, 5/9, 6/8). **नाड़ी** follows the
  repeating six-nakshatra cycle [आदि, मध्य, अन्त्य, अन्त्य, मध्य, आदि]
  (corrected Dec 2026; the old hand table drifted from Hasta onward).
- **मंगल दोष** is checked from लग्न, चन्द्र and शुक्र, not the Moon alone,
  with house-sign exceptions and cancellations (मंगल स्वराशि/उच्च, गुरु-युति/
  दृष्टि, चन्द्र-युति, परस्पर मंगलिक-भंग) — `lib/engine/mangal_dosha.dart`.
  Net verdicts only; the hit houses and cancelled reasons are reported.
- **वश्य** is degree-refined for धनु/मकर (half-sign split at 15°).
- **दोष-भंग टिप्पणियाँ:** bhakoot (same lord / mutual-friend lords), nadi
  (same rashi or same nakshatra) and gana (friendly lords) cancellations are
  named in the koota detail without changing the raw points.

`test/gun_milan_test.dart` pins the edge cases: same nakshatra (जन्म तारा),
Ashwini→Bharani, friend/neutral/enemy maitri, vashya mismatches, and a chart
where the dosha appears from the Lagna but not from the Moon.

## ग्रह परिचय (graha reference)

The विश्लेषण hub used to carry an **उपाय** screen: a table of gemstone, metal,
mantra with japa count, rudraksha, daan and deity per graha. It was removed on
07-12-2026 — suggesting ratna, mantra or daan is against the brand rule, and the
screen was exactly the high-risk category a payment gateway flags. Nothing was
lost that a reference needs.

What replaced it is `lib/engine/graha_reference.dart`: nine grahas, sixteen
fields each — स्वराशि, उच्च and नीच with degrees, मूलत्रिकोण with its range,
रत्न, धातु, वृक्ष and वृक्ष-वर्ग, वस्त्र-रंग, ग्रह-दिशा, दिग्बल दिशा, लिंग,
शुभ/पाप, अनाज, क्षेत्र, स्वाद — and a `matBhed` line wherever the texts
disagree. Every field names its source:

- **फलदीपिका** — श्लोक ६ (degrees), अध्याय २ tables (धातु, वस्त्र-रंग, स्वाद,
  रत्न, अनाज, क्षेत्र), श्लोक ३७ (वृक्ष-वर्ग).
- **बृहत् पराशर होरा शास्त्र** — समिधा श्लोक २१ (ग्रह-वृक्ष), षड्बल (दिग्बल).
- **ज्योतिष-रत्नाकर** — ग्रह-दिशा.
- **मुहूर्त-चिंतामणि** — नवरत्न श्लोक ९–११ (रत्न, धातु).
- **सर्वार्थ-चिन्तामणि** — श्लोक ७६ (लिंग, शुभ/पाप).

Two things the table deliberately keeps apart: **ग्रह-दिशा** (the direction a
graha rules) and **दिग्बल दिशा** (where it is strong in षड्बल). And where the
texts differ — शुक्र's मूलत्रिकोण ०°–५° against ०°–१५°, राहु/केतु's उच्च, बुध
and चन्द्र's धातु — both readings are recorded rather than one being picked
silently.

`test/graha_reference_test.dart` runs as pure Dart (`dart test/...` with a
package config) and also scans the copy for धारण/जप/मंत्र/दान/पूजा/गारंटी/
भविष्यवाणी, so the table cannot drift back into a prescription.

## Research & sky map

`ResearchScreen` has three tabs:

1. **ग्रह स्पष्ट** — true (स्पष्ट), mean (मध्यम), aphelion (मंदोच्च) and
   perihelion (शीघ्रोच्च) for the nine grahas plus Uranus/Neptune, with rashi,
   nakshatra/pada, gati, distance, declination and alt/az.
2. **आकाश मानचित्र** — a location-aware 3D sky map with two projections:
   **ग्लोब** (orthographic, the whole celestial sphere at once; front bright,
   back dimmed, **free 360° trackball rotation with inertia**) and **डोम**
   (gnomonic, a limited field of view). Both use
   `geoVector` → equatorial of date → RA/Dec → local sidereal time → alt/az,
   with drag/pinch, horizon, cardinal directions, zodiac belt, constellation
   lines, bright stars, planets and the lagna crosshair. A **live mode** refreshes
   the sky every 15 seconds without resetting the camera; a **time-lapse** moves
   it 10 minutes per second; **full-screen** and **search** make the map usable
   on a phone. The time slider and city picker move it manually. Tap a body or
   star for its alt/az, and use the chips to centre on the lagna or any planet.
3. **गणना** — ayanamsa, LST, obliquity, lagna and the model notes.

Engine files:

- `mean_elements.dart` — JPL J2000 elements + Kepler solver + Meeus lunar mean.
- `graha_research.dart` — the table rows.
- `sky_frame.dart` — alt/az for bodies, lagna, stars, ecliptic and rashi marks.
- `bright_stars.dart` — a compact bright-star catalogue.
- `constellations.dart` — line pairs for ten major constellations.

The true positions come from `astro_ephemeris`; the mean side is labelled as a
J2000 mean-element model. मंदोच्च/शीघ्रोच्च are heliocentric orbital
aphelion/perihelion, not a claim of the classical epicycle value. The sky frame
is built in an isolate; the map is a `CustomPainter`, so it stays offline and
light on low-end phones.

## Android platform folder

The Android project lives at `flutter/astrology-offline/android/` inside
`nasven-system` (applicationId `com.nasven.astrology.offline`) so GitHub Actions
can build signed release AABs cleanly without extra scaffolding steps.

## Two things found by actually running the analyzer

1. **Flutter 3.50 deprecates `package:flutter/material.dart`** in favour of
   `package:material_ui/material_ui.dart` (which exists on pub.dev at 1.11.1).
   That is a framework-wide migration, not a one-line change, so CI runs
   `flutter analyze --fatal-warnings` and not `--fatal-infos`; otherwise every
   PR fails on a deprecation we have deliberately deferred. The migration is
   its own task.
2. **The SQL splitter is a pure-Dart file** (`lib/data/sql_splitter.dart`) with
   no Flutter import, so its tests run without a Flutter SDK at all. It was
   moved out of `app_database.dart` for exactly that reason.

## Decisions this scaffold locks

1. **`sqflite`, not `drift`.** Six tables and hand-written queries. No code
   generation step, so CI stays fast and the build stays reproducible on any
   machine. Revisit only if reactive queries become painful.
2. **Schema is a `.sql` file, not Dart strings.** It can be read, diffed and
   tested like SQL, which is what it is.
3. **`engine_version` on every chart, `is_stale` flag beside it.**
   `ChartRepository` enforces it: a chart from another build is marked stale and
   recomputed, never shown as current. Marked on app start for all old rows.
4. **Backups are sealed, not plaintext.** AES-256-GCM under a PBKDF2 key from
   the user's passphrase; a wrong passphrase or a tampered file fails loudly
   instead of restoring half a client list.
5. **Schema v3 removes the CRM layer.** The `consultations` and `reminders` tables are dropped by migration (and purged from the sync outbox); old backups restore their clients and ignore the CRM keys. CRM lives in its own app now — this app is charts only, and carries no notification permission or plugin.
6. **No sync columns.** Guarded by a test, so nobody adds `server_id` by habit.
7. **A birth edit invalidates the chart cache.** `ClientRepository.updateClient`
   marks the client's charts stale when `dob`, `tob`, `tz_offset`, `lat` or
   `lon` changes, and `ChartRepository.loadFresh` ignores `is_stale = 1`.
   Guarded by `test/chart_invalidation_test.dart` and
   `test/repository_cache_test.dart`.
8. **Android Auto Backup is off.** `android:allowBackup="false"` plus
   `res/xml/data_extraction_rules.xml` keep client data out of cloud backup and
   device-to-device transfer.
9. **Cloud sync is hidden until it is real.** `SyncFeature.enabled = false`
   keeps the login card out of the shipping build while the protocol and
   transport remain tested.

## Milestones

- All 9 v1 milestones IMPLEMENTED plus v0.25.0 additions (Gun Milan PDF/print
  report, 36-year Yogini Dasha, Instant Prashna Kundli, and 3D Sky Map Deep-Sky
  Objects catalog). All analyzer and test gates run continuously in CI via
  `.github/workflows/flutter-offline-check.yml`.
- CRM removed in v0.11: consultations, fees ledger and reminder alarms are gone
  (schema v3 migration drops both tables); business tracking lives in the
  separate CRM app. The "आज" tab now shows the day's panchang and upcoming
  birthdays only.
- Rule 17 cloud sync: BUILT BUT HIDDEN — protocol, conflict law, run loop,
  SQLite outbox and HTTPS transport implemented and tested; the UI flag is off
  and the manifest has no INTERNET permission.

## Gates

`flutter analyze`, `flutter test` — wired in CI. On 2026-12-05 both were run
locally on Flutter 3.50.1 / Dart 3.14.0: `flutter test` = **127 passed**;
`flutter analyze` = **No issues found**. The schema itself was validated against
SQLite before commit: applied cleanly, inserts succeeded, and the check
constraints rejected a bad `chart_type`, a negative fee and a duplicate chart.
`test/repository_cache_test.dart` now also exercises the real schema in an
in-memory SQLite database.

## Rules that apply

- `flutter/astrology-offline/` inside `nasven-system` houses this sovereign mobile app.
- File cap 250 lines, PR cap 400 lines and 8 files (Rule 12, Rule 14 §9.3).
- No network calls in this app, ever.

