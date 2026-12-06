// Consultation model for NASVEN Jyotish Offline CRM.

class Consultation {
  const Consultation({
    this.id,
    required this.clientId,
    required this.heldOn,
    this.mode = 'call',
    this.subject,
    this.notes,
    this.feePaise = 0,
    this.followUpOn,
    this.status = 'done',
    required this.createdAt,
  });

  final int? id;
  final int clientId;
  final String heldOn; // 'YYYY-MM-DD'
  final String mode; // 'call' | 'whatsapp' | 'person' | 'other'
  final String? subject;
  final String? notes;
  final int feePaise;
  final String? followUpOn; // 'YYYY-MM-DD'
  final String status; // 'planned' | 'done' | 'cancelled'
  final String createdAt;

  double get feeRupees => feePaise / 100.0;

  String get modeHindi {
    switch (mode) {
      case 'call':
        return 'फ़ोन कॉल (Call)';
      case 'whatsapp':
        return 'व्हाट्सएप (WhatsApp)';
      case 'person':
        return 'व्यक्तिगत भेंट (In-Person)';
      default:
        return 'अन्य (Other)';
    }
  }

  String get statusHindi {
    switch (status) {
      case 'done':
        return 'संपन्न';
      case 'planned':
        return 'नियोजित';
      case 'cancelled':
        return 'रद्द';
      default:
        return status;
    }
  }

  static Consultation fromRow(Map<String, Object?> row) => Consultation(
    id: row['id'] as int?,
    clientId: row['client_id'] as int,
    heldOn: row['held_on'] as String,
    mode: row['mode'] as String? ?? 'call',
    subject: row['subject'] as String?,
    notes: row['notes'] as String?,
    feePaise: (row['fee_paise'] as num? ?? 0).toInt(),
    followUpOn: row['follow_up_on'] as String?,
    status: row['status'] as String? ?? 'done',
    createdAt: row['created_at'] as String,
  );

  Map<String, Object?> toRow({bool includeId = true}) {
    final row = <String, Object?>{
      'client_id': clientId,
      'held_on': heldOn,
      'mode': mode,
      'subject': subject,
      'notes': notes,
      'fee_paise': feePaise,
      'follow_up_on': followUpOn,
      'status': status,
      'created_at': createdAt,
    };
    if (includeId && id != null) {
      row['id'] = id;
    }
    return row;
  }

  Consultation copyWith({
    int? id,
    int? clientId,
    String? heldOn,
    String? mode,
    String? subject,
    String? notes,
    int? feePaise,
    String? followUpOn,
    String? status,
    String? createdAt,
  }) => Consultation(
    id: id ?? this.id,
    clientId: clientId ?? this.clientId,
    heldOn: heldOn ?? this.heldOn,
    mode: mode ?? this.mode,
    subject: subject ?? this.subject,
    notes: notes ?? this.notes,
    feePaise: feePaise ?? this.feePaise,
    followUpOn: followUpOn ?? this.followUpOn,
    status: status ?? this.status,
    createdAt: createdAt ?? this.createdAt,
  );
}
