// The name a report is saved and shared under.
//
// Kept pure and separate: the file name ends up on a WhatsApp message to a
// client, so it must be safe on a file system and still readable — including
// when the client's name is in Devanagari.

class ReportFileName {
  const ReportFileName._();

  /// e.g. `NASVEN_Kundali_Test_Jataka_20261122`
  static String build({required String clientName, required DateTime on}) {
    final cleaned = clientName
        .trim()
        .replaceAll(RegExp(r'[^\p{L}\p{M}\p{N}\s-]', unicode: true), '')
        .replaceAll(RegExp(r'\s+'), '_');
    final base = cleaned.isEmpty ? 'Jataka' : cleaned;
    // Keep the whole path under file-system limits even for a very long name
    // (Devanagari is up to 3 bytes per code point, NAME_MAX is bytes).
    const int maxBase = 60;
    final String safeBase = base.runes.length <= maxBase
        ? base
        : String.fromCharCodes(base.runes.take(maxBase));
    final stamp = '${on.year}'
        '${on.month.toString().padLeft(2, '0')}'
        '${on.day.toString().padLeft(2, '0')}';
    return 'NASVEN_Kundali_${safeBase}_$stamp';
  }
}
