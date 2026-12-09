// One place for the version the UI shows.
//
// Keep in step with `pubspec.yaml`. The release workflow reads the git tag, so
// a mismatch here is a release-note bug rather than a runtime one, but it is
// still better than the same string hard-coded inside a settings screen.

class AppInfo {
  const AppInfo._();

  static const String version = '0.25.10';
  static const int build = 46;
  static const String display = 'संस्करण $version (बिल्ड $build)';
}
