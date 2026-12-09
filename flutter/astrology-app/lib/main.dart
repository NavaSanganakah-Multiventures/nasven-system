import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'screens/splash_screen.dart';
import 'theme/app_theme.dart';

void main() {
  runApp(const ProviderScope(child: NasvenApp()));
}

class NasvenApp extends StatelessWidget {
  const NasvenApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'NASVEN Jyotish',
      debugShowCheckedModeBanner: false,
      theme: buildNasvenTheme(),
      home: const AuthGate(),
    );
  }
}
