# NASVEN Jyotish — Online Android App

The online Flutter app uses the NASVEN astrology API and is a separate product
from [NASVEN Jyotish Offline](../astrology-offline/README.md). The source tree
contains screens for charts, panchang, matching, dasha, appointments and plans;
actual backend availability and user access must be verified separately.

- App version and dependencies: [pubspec.yaml](pubspec.yaml)
- Architecture and planned features: [MODULE_GUIDE.md](MODULE_GUIDE.md)

## Local development

```bash
flutter pub get
flutter analyze
flutter test
flutter run
```

Run the tests with their declared test fixtures; a successful build is not
proof that every live API or account flow works.

## Release

The [Google Play workflow](../../.github/workflows/deploy-astrology-app-play.yml)
can upload qualifying pull-request builds to the internal track and qualifying
main builds to production. Check the exact workflow run, approvals and release
scope before publishing; documentation-only edits do not match its path filters.
