// Remembers the astrologer's theme choice between launches.

import 'dart:convert';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:path_provider/path_provider.dart';

class ThemeController extends ValueNotifier<ThemeMode> {
  ThemeController._() : super(ThemeMode.system);

  static final ThemeController instance = ThemeController._();

  static const String _fileName = 'ui_prefs.json';

  Future<void> load() async {
    try {
      final File file = await _file();
      if (!file.existsSync()) return;
      final Map<String, dynamic> map =
          jsonDecode(await file.readAsString()) as Map<String, dynamic>;
      value = _fromName(map['themeMode'] as String?);
    } catch (_) {
      // A preferences file that cannot be read must never block startup.
    }
  }

  Future<void> setMode(ThemeMode mode) async {
    if (value == mode) return;
    value = mode;
    try {
      final File file = await _file();
      await file.writeAsString(jsonEncode(<String, String>{'themeMode': mode.name}));
    } catch (_) {
      // Losing the preference is harmless.
    }
  }

  Future<void> toggle(Brightness current) =>
      setMode(current == Brightness.dark ? ThemeMode.light : ThemeMode.dark);

  Future<File> _file() async {
    final Directory dir = await getApplicationSupportDirectory();
    if (!dir.existsSync()) await dir.create(recursive: true);
    return File('${dir.path}/$_fileName');
  }

  static ThemeMode _fromName(String? name) => switch (name) {
        'light' => ThemeMode.light,
        'dark' => ThemeMode.dark,
        _ => ThemeMode.system,
      };
}
