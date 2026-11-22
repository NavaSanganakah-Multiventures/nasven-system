// The universal syncable envelope from Rule 17 §4.1, as Dart.
//
// Pure data: no database, no HTTP. The engine and its tests work on these, so
// the protocol can be proven before any transport exists.

import 'dart:convert';

enum SyncStatus {
  pending,
  synced,
  conflict;

  static SyncStatus parse(String? raw) {
    switch (raw) {
      case 'SYNCED':
        return SyncStatus.synced;
      case 'CONFLICT':
        return SyncStatus.conflict;
      default:
        return SyncStatus.pending;
    }
  }

  String get wire => switch (this) {
    SyncStatus.pending => 'PENDING',
    SyncStatus.synced => 'SYNCED',
    SyncStatus.conflict => 'CONFLICT',
  };
}

class SyncEnvelope {
  const SyncEnvelope({
    required this.id,
    required this.table,
    required this.orgId,
    required this.createdAt,
    required this.updatedAt,
    required this.payload,
    this.status = SyncStatus.pending,
    this.isDeleted = false,
  });

  /// UUID v4 — the only identifier the server ever sees.
  final String id;

  /// Which local table this row belongs to, e.g. `clients`.
  final String table;

  /// Tenant isolation (Rule 17 §4.1).
  final String orgId;

  final String createdAt;

  /// ISO-8601 UTC. The whole conflict law hangs off this field.
  final String updatedAt;

  final Map<String, Object?> payload;
  final SyncStatus status;
  final bool isDeleted;

  SyncEnvelope copyWith({SyncStatus? status}) => SyncEnvelope(
    id: id,
    table: table,
    orgId: orgId,
    createdAt: createdAt,
    updatedAt: updatedAt,
    payload: payload,
    status: status ?? this.status,
    isDeleted: isDeleted,
  );

  Map<String, Object?> toJson() => <String, Object?>{
    'id': id,
    'table': table,
    'org_id': orgId,
    'created_at': createdAt,
    'updated_at': updatedAt,
    'sync_status': status.wire,
    'is_deleted': isDeleted ? 1 : 0,
    'payload': payload,
  };

  String toJsonString() => jsonEncode(toJson());

  static SyncEnvelope fromJson(Map<String, Object?> json) => SyncEnvelope(
    id: json['id'] as String,
    table: json['table'] as String,
    orgId: json['org_id'] as String,
    createdAt: json['created_at'] as String,
    updatedAt: json['updated_at'] as String,
    payload: (json['payload'] as Map?)?.cast<String, Object?>() ?? const <String, Object?>{},
    status: SyncStatus.parse(json['sync_status'] as String?),
    isDeleted: (json['is_deleted'] as num?)?.toInt() == 1,
  );
}
