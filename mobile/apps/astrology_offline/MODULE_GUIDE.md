# NASVEN Jyotish — Offline (Android)

**Status: PARTIAL.** The 9 v1 milestones are **IMPLEMENTED** and covered by tests. Rule 17 Sovereign Cloud Sync is **PARTIAL**: the envelope, the conflict law and the sync run are **IMPLEMENTED** and tested; storage wiring (schema v2 outbox) and the HTTP transport are **PLANNED** — no endpoint exists and the app still has no INTERNET permission. The report pipeline is **PARTIAL**: A4 HTML generation, the native print adapter and PDF-via-share-sheet are implemented; the ring on a physical device is still unverified (spike PR #213).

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
| Consultation & reminder repository | `lib/data/consultation_client_repository.dart` |
| Consultation entry form | `lib/screens/consultation_form_screen.dart` |
| Reminders & followup hub | `lib/screens/reminders_screen.dart` |
| Reminder alarm policy (what rings, when) | `lib/notifications/reminder_schedule.dart` |
| Local notification scheduler | `lib/notifications/notification_service.dart` |
| Reminder → alarm sync (on start and on change) | `lib/notifications/reminder_sync.dart` |
| Reminder schedule test suite | `test/reminder_schedule_test.dart` |
| Client consultations card | `lib/widgets/client_consultations_card.dart` |
| Consultation & reminder test suite | `test/consultation_client_test.dart` |
| A4 HTML report & SVG Kundli generator | `lib/report/report_generator.dart` |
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
| Chart payload codec (store/read) | `lib/data/chart_codec.dart` |
| Chart freshness & codec tests | `test/chart_freshness_test.dart`, `test/chart_codec_test.dart` |
| Rule 17 sync envelope (§4.1) | `lib/sync/sync_envelope.dart` |
| Conflict resolution law (§4.3) | `lib/sync/conflict_resolver.dart` |
| Sync run: push, pull, resolve | `lib/sync/sync_engine.dart` |
| Transport interface (HTTP: PLANNED) | `lib/sync/sync_transport.dart` |
| Sync envelope, conflict & engine tests | `test/sync_envelope_test.dart`, `test/sync_engine_test.dart` |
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
3. **`engine_version` on every chart, `is_stale` flag beside it.**
   `ChartRepository` enforces it: a chart from another build is marked stale and
   recomputed, never shown as current. Marked on app start for all old rows.
4. **Backups are sealed, not plaintext.** AES-256-GCM under a PBKDF2 key from
   the user's passphrase; a wrong passphrase or a tampered file fails loudly
   instead of restoring half a client list.
5. **Money in integer paise.** Guarded by a test.
6. **No sync columns.** Guarded by a test, so nobody adds `server_id` by habit.

## Milestones

- All 9 v1 milestones IMPLEMENTED and verified by tests (35 tests passing).
- Reminder alarms: IMPLEMENTED — local notifications at 09:00 on the due date,
  re-armed after reboot, rebuilt from the database on every start.
- Rule 17 cloud sync: PARTIAL — protocol, conflict law and run loop implemented
  and tested; storage wiring and HTTP transport PLANNED.

## Gates

`flutter analyze`, `flutter test` — wired in CI. On 2026-11-22 both were run
locally on Flutter 3.50.1 / Dart 3.14.0: `flutter test` = **35 passed**;
`flutter analyze` = 0 errors, 0 warnings (25 `info`s, all the framework's
`material.dart` → `material_ui` deprecation notice, app-wide and pre-existing).
The schema itself was validated against
SQLite before commit: applied cleanly, inserts succeeded, and the check
constraints rejected a bad `chart_type`, a negative fee and a duplicate chart.

## Rules that apply

- `mobile/apps/<name>/` mirrors `frontend/apps/<name>/`; one app per folder.
- File cap 250 lines, PR cap 400 lines and 8 files (Rule 12, Rule 14 §9.3).
- No network calls in this app, ever.
