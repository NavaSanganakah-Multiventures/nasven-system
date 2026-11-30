// Translates remote Rule 17 SyncEnvelope payloads into local SQLite row maps.
// Kept pure & database-free for fast unit testing.

import 'sync_envelope.dart';

Map<String, Object?> remoteToClientRow(SyncEnvelope remote) {
  final p = remote.payload;
  return <String, Object?>{
    'name': (p['name'] as String?) ?? 'अज्ञात जातक',
    'father_name': p['father_name'] as String?,
    'mother_name': p['mother_name'] as String?,
    'grandfather_name': p['grandfather_name'] as String?,
    'gender': p['gender'] as String?,
    'dob': (p['dob'] as String?) ?? '1990-01-01',
    'tob': (p['tob'] as String?) ?? '10:30:00',
    'tz_offset': (p['tz_offset'] as num?)?.toDouble() ?? 5.5,
    'place_name': (p['place_name'] as String?) ?? 'New Delhi',
    'lat': (p['lat'] as num?)?.toDouble() ?? 28.6139,
    'lon': (p['lon'] as num?)?.toDouble() ?? 77.209,
    'description': p['description'] as String?,
    'is_archived': remote.isDeleted ? 1 : ((p['is_archived'] as num?)?.toInt() ?? 0),
    'created_at': (p['created_at'] as String?) ?? remote.createdAt,
    'updated_at': (p['updated_at'] as String?) ?? remote.updatedAt,
  };
}

Map<String, Object?> remoteToConsultationRow(SyncEnvelope remote, int localClientId) {
  final p = remote.payload;
  return <String, Object?>{
    'client_id': localClientId,
    'held_on': (p['held_on'] as String?) ?? remote.createdAt.substring(0, 10),
    'mode': (p['mode'] as String?) ?? 'call',
    'subject': p['subject'] as String?,
    'notes': p['notes'] as String?,
    'fee_paise': (p['fee_paise'] as num?)?.toInt() ?? 0,
    'follow_up_on': p['follow_up_on'] as String?,
    'status': remote.isDeleted ? 'cancelled' : ((p['status'] as String?) ?? 'done'),
    'created_at': (p['created_at'] as String?) ?? remote.createdAt,
  };
}

Map<String, Object?> remoteToReminderRow(SyncEnvelope remote, int? localClientId) {
  final p = remote.payload;
  return <String, Object?>{
    'client_id': localClientId,
    'due_on': (p['due_on'] as String?) ?? remote.createdAt.substring(0, 10),
    'kind': (p['kind'] as String?) ?? 'custom',
    'note': p['note'] as String?,
    'is_done': (p['is_done'] as num?)?.toInt() ?? 0,
    'created_at': (p['created_at'] as String?) ?? remote.createdAt,
  };
}
