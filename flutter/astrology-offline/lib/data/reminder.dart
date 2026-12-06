// Reminder model for NASVEN Jyotish Offline CRM.

class Reminder {
  const Reminder({
    this.id,
    this.clientId,
    required this.dueOn,
    this.kind = 'followup',
    this.note,
    this.isDone = false,
    required this.createdAt,
  });

  final int? id;
  final int? clientId;
  final String dueOn; // 'YYYY-MM-DD'
  final String kind; // 'birthday'|'anniversary'|'followup'|'muhurat'|'custom'
  final String? note;
  final bool isDone;
  final String createdAt;

  String get kindHindi {
    switch (kind) {
      case 'birthday':
        return 'जन्मदिन';
      case 'anniversary':
        return 'वर्षगाँठ';
      case 'followup':
        return 'परामर्श फ़ॉलो-अप';
      case 'muhurat':
        return 'शुभ मुहूर्त';
      default:
        return 'अन्य स्मरण';
    }
  }

  static Reminder fromRow(Map<String, Object?> row) => Reminder(
    id: row['id'] as int?,
    clientId: row['client_id'] as int?,
    dueOn: row['due_on'] as String,
    kind: row['kind'] as String? ?? 'followup',
    note: row['note'] as String?,
    isDone: (row['is_done'] as int? ?? 0) == 1,
    createdAt: row['created_at'] as String,
  );

  Map<String, Object?> toRow({bool includeId = true}) {
    final row = <String, Object?>{
      'client_id': clientId,
      'due_on': dueOn,
      'kind': kind,
      'note': note,
      'is_done': isDone ? 1 : 0,
      'created_at': createdAt,
    };
    if (includeId && id != null) {
      row['id'] = id;
    }
    return row;
  }

  Reminder copyWith({
    int? id,
    int? clientId,
    String? dueOn,
    String? kind,
    String? note,
    bool? isDone,
    String? createdAt,
  }) => Reminder(
    id: id ?? this.id,
    clientId: clientId ?? this.clientId,
    dueOn: dueOn ?? this.dueOn,
    kind: kind ?? this.kind,
    note: note ?? this.note,
    isDone: isDone ?? this.isDone,
    createdAt: createdAt ?? this.createdAt,
  );
}
