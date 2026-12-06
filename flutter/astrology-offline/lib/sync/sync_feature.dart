// Whether the Rule 17 cloud-sync UI is shipped in this build.
//
// The product promise is "no login, no server, no network permission", and the
// Android manifest deliberately carries no INTERNET permission. Until that
// changes, the sync card must not be shown. The protocol, conflict law and
// transport stay in the repository for a future release that adds the
// permission and finishes the endpoint wiring.

class SyncFeature {
  const SyncFeature._();

  /// Flip to true only together with the INTERNET permission, a real endpoint,
  /// and an updated privacy policy.
  static const bool enabled = false;
}
