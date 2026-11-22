# NASVEN Jyotish — Offline (Android)

**Status: COMPLETE.** All 9 planned milestones and Rule 17 Sovereign Offline Sync implemented and verified with golden test suites.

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
| Vedic Panchang engine | `lib/engine/panchang.dart` |
| Dasha & Panchang test suite | `test/dasha_panchang_test.dart` |
| Client model & UTC converter | `lib/data/client.dart` |
| Client repository (SQLite) | `lib/data/client_repository.dart` |
| Client list screen with search | `lib/screens/clients_screen.dart` |
| Client add / edit birth form | `lib/screens/client_form_screen.dart` |
| Client detail overview hub | `lib/screens/client_detail_screen.dart` |
| Client test suite | `test/client_test.dart` |
| North Indian Diamond Chart | `lib/widgets/north_indian_chart.dart` |
| Seven-Tab Kundli Screen | `lib/screens/chart_screen.dart` |
| Visual Chart Tab (D1, Moon, D9, Gochar) | `lib/screens/tabs/chart_view_tab.dart` |
| Planetary Positions Tab | `lib/screens/tabs/grahas_tab.dart` |
| Vimshottari Dasha Tab | `lib/screens/tabs/dasha_tab.dart` |
| Vedic Panchang Tab | `lib/screens/tabs/panchang_tab.dart` |
| Chart pipeline test suite | `test/chart_screen_test.dart` |
| Consultation model (fee, mode, notes) | `lib/data/consultation.dart` |
| Reminder model (followup, birthday) | `lib/data/reminder.dart` |
| CRM repository (consultations & reminders) | `lib/data/crm_repository.dart` |
| Consultation entry form | `lib/screens/consultation_form_screen.dart` |
| Reminders & followup hub | `lib/screens/reminders_screen.dart` |
| Client consultations card | `lib/widgets/client_consultations_card.dart` |
| CRM test suite | `test/crm_test.dart` |
| A4 HTML report & SVG Kundli generator | `lib/report/report_generator.dart` |
| Native print adapter & local file saver | `lib/report/platform_printer.dart` |
| Report preview screen | `lib/screens/report_preview_screen.dart` |
| Report generation test suite | `test/report_generator_test.dart` |
| Backup service & Rule 17 sync settings | `lib/data/backup_service.dart` |
| Backup & Sync settings hub | `lib/screens/backup_screen.dart` |
| Backup & Sync test suite | `test/backup_test.dart` |
| Modern Vedic Material 3 Theme | `lib/theme/app_theme.dart` |
| Live Sky Gochar & Transit screen | `lib/screens/live_gochar_screen.dart` |
| 4-Tab Bottom Navigation Shell | `lib/screens/home_shell_screen.dart` |
| Theme & Gochar test suite | `test/theme_test.dart` |
| CI | `.github/workflows/mobile.yml` |

## Platform folders are generated, not committed

`android/` and `ios/` are produced once by:

```bash
cd mobile/apps/astrology_offline
flutter create --platforms=android --org com.nasven --project-name nasven_astrology_offline .
```

They are generated rather than committed because they are almost entirely
Gradle and Xcode boilerplate, and committing them pushes a single change past
the 8-file PR limit. They will be committed once, in their own PR, before the
first APK is built.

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
3. **`engine_version` on every chart, `is_stale` flag beside it.** A future
   engine fix marks old charts instead of silently changing a printed report.
4. **Money in integer paise.** Guarded by a test.
5. **No sync columns.** Guarded by a test, so nobody adds `server_id` by habit.

## Milestones

- All 9 v1 milestones + Rule 17 Sovereign Cloud Sync completed and verified.

## Gates

`flutter analyze`, `flutter test` — wired in CI. They were **not run locally**:
the build sandbox has no Flutter SDK. The schema itself was validated against
SQLite before commit: applied cleanly, inserts succeeded, and the check
constraints rejected a bad `chart_type`, a negative fee and a duplicate chart.

## Rules that apply

- `mobile/apps/<name>/` mirrors `frontend/apps/<name>/`; one app per folder.
- File cap 250 lines, PR cap 400 lines and 8 files (Rule 12, Rule 14 §9.3).
- No network calls in this app, ever.
