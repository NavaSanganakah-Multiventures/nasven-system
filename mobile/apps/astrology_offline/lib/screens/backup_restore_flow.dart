// The restore flow: choose a file, unlock it, confirm, import.
//
// Kept out of `backup_screen.dart` so that screen stays inside the Rule 12
// line budget and keeps only presentation. Every step here is a decision the
// astrologer makes, in order, before a single row is written.

import 'package:flutter/material.dart';

import '../data/backup_service.dart';
import '../data/backup_vault.dart';
import '../widgets/backup_file_picker.dart';
import '../widgets/passphrase_prompt.dart';

/// Runs the whole restore flow. Returns null when the astrologer cancels.
///
/// Throws [FormatException] when there is nothing to restore or the file
/// cannot be opened; the caller shows that message as-is.
Future<ImportResult?> runRestoreFlow(
  BuildContext context, {
  required BackupService service,
  required BackupVault vault,
}) async {
  final files = await vault.list();
  if (files.isEmpty) {
    throw const FormatException('कोई बैकअप फ़ाइल नहीं मिली');
  }
  if (!context.mounted) return null;

  final path = await pickBackupFile(context, files);
  if (path == null) return null;

  String? passphrase;
  if (await vault.needsPassphrase(path)) {
    if (!context.mounted) return null;
    passphrase = await askPassphrase(
      context,
      title: 'बैकअप खोलें',
      actionLabel: 'खोलें',
    );
    if (passphrase == null) return null;
  }

  if (!context.mounted) return null;
  final confirmed = await showDialog<bool>(
    context: context,
    builder: (ctx) => AlertDialog(
      title: const Text('बैकअप रीस्टोर करें?'),
      content: const Text('डेटा रीस्टोर किया जाएगा।'),
      actions: [
        TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('रद्द करें')),
        ElevatedButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('रीस्टोर करें')),
      ],
    ),
  );
  if (confirmed != true) return null;

  final payload = await vault.read(path, passphrase: passphrase);
  return service.importFromJsonMap(payload);
}
