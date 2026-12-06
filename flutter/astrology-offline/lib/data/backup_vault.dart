// File layer for backups: sealed envelopes on disk, and reading them back.
//
// Kept apart from `backup_service.dart` (which moves rows in and out of the
// database) so each file has one job and both stay inside the Rule 12 budget.

import 'dart:convert';
import 'dart:io';

import 'package:path/path.dart' as p;
import 'package:path_provider/path_provider.dart';

import 'backup_crypto.dart';

class BackupVault {
  BackupVault({Directory? baseDir}) : _baseDir = baseDir;

  final Directory? _baseDir;

  /// Sealed backups carry this extension; `.json` files are the legacy
  /// plaintext format that earlier builds wrote.
  static const String sealedExtension = 'nasvenbackup';
  static const String legacyExtension = 'json';

  Future<Directory> _backupsDir() async {
    final root = _baseDir ?? await getApplicationDocumentsDirectory();
    final dir = Directory(p.join(root.path, 'backups'));
    if (!dir.existsSync()) {
      await dir.create(recursive: true);
    }
    return dir;
  }

  /// Seals [payload] with [passphrase] and writes it. Returns the file path.
  Future<String> save(Map<String, dynamic> payload, String passphrase) async {
    final envelope = await BackupCrypto.seal(payload, passphrase);
    final dir = await _backupsDir();
    final stamp = DateTime.now().toUtc().toIso8601String().replaceAll(':', '-').split('.').first;
    final file = File(p.join(dir.path, 'nasven_jyotish_backup_$stamp.$sealedExtension'));
    await file.writeAsString(jsonEncode(envelope));
    return file.path;
  }

  /// Newest first.
  Future<List<File>> list() async {
    final dir = await _backupsDir();
    final files = dir
        .listSync()
        .whereType<File>()
        .where((f) => f.path.endsWith('.$sealedExtension') || f.path.endsWith('.$legacyExtension'))
        .toList();
    files.sort((a, b) => b.statSync().modified.compareTo(a.statSync().modified));
    return files;
  }

  /// True when this file is sealed and therefore needs a passphrase.
  Future<bool> needsPassphrase(String path) async {
    try {
      final decoded = jsonDecode(await File(path).readAsString());
      return decoded is Map && BackupCrypto.looksEncrypted(decoded.cast<String, dynamic>());
    } catch (_) {
      return false; // `read()` reports the real problem with a clear message
    }
  }

  /// Reads a backup file. Sealed files need a passphrase; a legacy plaintext
  /// file is returned as-is so old backups still restore.
  Future<Map<String, dynamic>> read(String path, {String? passphrase}) async {
    final text = await File(path).readAsString();
    final Object? decoded;
    try {
      decoded = jsonDecode(text);
    } on FormatException {
      throw const FormatException('बैकअप फ़ाइल अपठनीय है (Backup file is not JSON)');
    }
    if (decoded is! Map) {
      throw const FormatException('बैकअप फ़ाइल अपेक्षित रूप में नहीं है (Backup shape)');
    }

    final map = decoded.cast<String, dynamic>();
    if (!BackupCrypto.looksEncrypted(map)) {
      return map;
    }
    if (passphrase == null || passphrase.isEmpty) {
      throw const FormatException(
        'यह बैकअप एन्क्रिप्टेड है — पासफ़्रेज़ आवश्यक है (Encrypted backup needs a passphrase)',
      );
    }
    return BackupCrypto.open(map, passphrase);
  }
}
