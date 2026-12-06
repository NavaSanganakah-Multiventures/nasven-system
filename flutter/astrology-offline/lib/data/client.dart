// Client data model for NASVEN Jyotish Offline.
//
// Represents a native/jataka profile stored in local SQLite 'clients' table.

class Client {
  const Client({
    this.id,
    required this.name,
    this.fatherName,
    this.motherName,
    this.grandfatherName,
    this.gender,
    required this.dob,
    required this.tob,
    this.tzOffset = 5.5,
    required this.placeName,
    required this.lat,
    required this.lon,
    this.description,
    this.isArchived = false,
    required this.createdAt,
    required this.updatedAt,
  });

  final int? id;
  final String name;
  final String? fatherName;
  final String? motherName;
  final String? grandfatherName;
  final String? gender; // 'male' | 'female' | 'other'
  final String dob; // 'YYYY-MM-DD'
  final String tob; // 'HH:MM:SS'
  final double tzOffset;
  final String placeName;
  final double lat;
  final double lon;
  final String? description;
  final bool isArchived;
  final String createdAt;
  final String updatedAt;

  static Client fromRow(Map<String, Object?> row) => Client(
    id: row['id'] as int?,
    name: row['name'] as String,
    fatherName: row['father_name'] as String?,
    motherName: row['mother_name'] as String?,
    grandfatherName: row['grandfather_name'] as String?,
    gender: row['gender'] as String?,
    dob: row['dob'] as String,
    tob: row['tob'] as String,
    tzOffset: (row['tz_offset'] as num?)?.toDouble() ?? 5.5,
    placeName: row['place_name'] as String,
    lat: (row['lat'] as num).toDouble(),
    lon: (row['lon'] as num).toDouble(),
    description: row['description'] as String?,
    isArchived: (row['is_archived'] as int? ?? 0) == 1,
    createdAt: row['created_at'] as String,
    updatedAt: row['updated_at'] as String,
  );

  Map<String, Object?> toRow({bool includeId = true}) {
    final row = <String, Object?>{
      'name': name,
      'father_name': fatherName,
      'mother_name': motherName,
      'grandfather_name': grandfatherName,
      'gender': gender,
      'dob': dob,
      'tob': tob,
      'tz_offset': tzOffset,
      'place_name': placeName,
      'lat': lat,
      'lon': lon,
      'description': description,
      'is_archived': isArchived ? 1 : 0,
      'created_at': createdAt,
      'updated_at': updatedAt,
    };
    if (includeId && id != null) {
      row['id'] = id;
    }
    return row;
  }

  Client copyWith({
    int? id,
    String? name,
    String? fatherName,
    String? motherName,
    String? grandfatherName,
    String? gender,
    String? dob,
    String? tob,
    double? tzOffset,
    String? placeName,
    double? lat,
    double? lon,
    String? description,
    bool? isArchived,
    String? createdAt,
    String? updatedAt,
  }) => Client(
    id: id ?? this.id,
    name: name ?? this.name,
    fatherName: fatherName ?? this.fatherName,
    motherName: motherName ?? this.motherName,
    grandfatherName: grandfatherName ?? this.grandfatherName,
    gender: gender ?? this.gender,
    dob: dob ?? this.dob,
    tob: tob ?? this.tob,
    tzOffset: tzOffset ?? this.tzOffset,
    placeName: placeName ?? this.placeName,
    lat: lat ?? this.lat,
    lon: lon ?? this.lon,
    description: description ?? this.description,
    isArchived: isArchived ?? this.isArchived,
    createdAt: createdAt ?? this.createdAt,
    updatedAt: updatedAt ?? this.updatedAt,
  );

  /// A safe form of [toUtcDateTime] for legacy rows whose `dob`/`tob` may not
  /// match the current format. Returns null instead of throwing.
  DateTime? tryToUtcDateTime() {
    try {
      return toUtcDateTime();
    } on FormatException {
      return null;
    } on RangeError {
      return null;
    } on ArgumentError {
      return null;
    }
  }

  /// Converts the local date and time of birth into a UTC DateTime object
  /// using the recorded [tzOffset].
  DateTime toUtcDateTime() {
    final dateParts = dob.split('-').map(int.parse).toList();
    final timeParts = tob.split(':').map(int.parse).toList();
    final year = dateParts[0];
    final month = dateParts[1];
    final day = dateParts[2];
    final hour = timeParts[0];
    final minute = timeParts[1];
    final second = timeParts.length > 2 ? timeParts[2] : 0;

    final offsetMinutes = (tzOffset * 60).round();
    final localTime = DateTime.utc(year, month, day, hour, minute, second);
    return localTime.subtract(Duration(minutes: offsetMinutes));
  }
}
