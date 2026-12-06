// Backup file chooser.
//
// The app has no network and no file-picker plugin, so restore lists the files
// the app itself wrote into its own `backups/` folder. Nothing outside that
// folder can be read, which is the point.

import 'dart:io';

import 'package:path/path.dart' as p;

import 'package:flutter/material.dart';

Future<String?> pickBackupFile(BuildContext context, List<File> files) {
  if (files.isEmpty) return Future<String?>.value(null);

  return showDialog<String>(
    context: context,
    builder: (ctx) => SimpleDialog(
      title: const Text('बैकअप चुनें'),
      children: [
        for (final file in files)
          SimpleDialogOption(
            onPressed: () => Navigator.pop(ctx, file.path),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(p.basename(file.path), style: const TextStyle(fontSize: 13)),
                Text(
                  _describe(file),
                  style: const TextStyle(fontSize: 11),
                ),
              ],
            ),
          ),
        TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('रद्द करें')),
      ],
    ),
  );
}

String _describe(File file) {
  try {
    final stat = file.statSync();
    final kb = (stat.size / 1024).toStringAsFixed(1);
    final when = stat.modified.toLocal().toIso8601String().split('T').first;
    return '$when · $kb KB';
  } catch (_) {
    return 'आकार अज्ञात';
  }
}
