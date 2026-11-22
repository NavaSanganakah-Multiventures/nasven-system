// The wire side of Rule 17 sync, kept behind an interface.
//
// There is no `/api/v1/mobile/sync` endpoint yet, so the HTTP implementation is
// deliberately absent rather than guessed at: a transport that pretends to
// succeed would mark rows SYNCED and lose them. Everything above this line can
// therefore be built and tested now, and the endpoint dropped in later.

import 'sync_envelope.dart';

class SyncTransportException implements Exception {
  const SyncTransportException(this.message);

  final String message;

  @override
  String toString() => 'SyncTransportException: $message';
}

class SyncPushResult {
  const SyncPushResult({
    required this.accepted,
    this.rejected = const <String>[],
    this.serverTime,
  });

  final List<String> accepted;
  final List<String> rejected;

  /// Server clock at the end of the push, used as the next `since`.
  final String? serverTime;
}

class SyncPullResult {
  const SyncPullResult({required this.changes, this.serverTime});

  final List<SyncEnvelope> changes;
  final String? serverTime;
}

abstract class SyncTransport {
  Future<SyncPushResult> push({
    required String orgId,
    required List<SyncEnvelope> changes,
  });

  Future<SyncPullResult> pull({required String orgId, required String? since});
}

/// The transport in force until the endpoint exists.
class UnconfiguredTransport implements SyncTransport {
  const UnconfiguredTransport();

  static const String reason =
      'No sync endpoint is configured — Rule 17 §4.4 needs api.nasven.com/api/v1/mobile/sync';

  @override
  Future<SyncPushResult> push({
    required String orgId,
    required List<SyncEnvelope> changes,
  }) async => throw const SyncTransportException(reason);

  @override
  Future<SyncPullResult> pull({required String orgId, required String? since}) async =>
      throw const SyncTransportException(reason);
}
